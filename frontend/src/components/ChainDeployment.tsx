"use client";

import { useState } from "react";
import { createPublicClient, createWalletClient, custom, encodeDeployData, http, isAddress, type Abi, type AbiParameter, type Hex } from "viem";
import { arbitrumSepolia, baseSepolia, sepolia } from "viem/chains";
import { Transaction } from "@mysten/sui/transactions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useChainWallet } from "@/context/ChainWalletContext";
import { chains, type NewChain } from "@/services/chains";
import { SolanaDeployment } from "@/components/SolanaDeployment";
import { verifiedArtifact } from "@/services/verifiedArtifact";

type EvmArtifact = { abi: Abi; bytecode: Hex };
type SuiArtifact = { modules: string[]; dependencies: string[] };
type Review = { address: string; args: string; network: number; gas?: bigint };
const evmNetworks = [sepolia, baseSepolia, arbitrumSepolia];

function convertArgument(parameter: AbiParameter, value: unknown): unknown {
  if (parameter.type.endsWith("]") && Array.isArray(value)) {
    const inner = parameter.type.slice(0, parameter.type.lastIndexOf("["));
    return value.map((entry) => convertArgument({ ...parameter, type: inner }, entry));
  }
  if (parameter.type === "tuple" && "components" in parameter) {
    if (Array.isArray(value)) return parameter.components.map((entry, index) => convertArgument(entry, value[index]));
    if (value && typeof value === "object") {
      const fields = value as Record<string, unknown>;
      return Object.fromEntries(parameter.components.map((entry) => [entry.name, convertArgument(entry, fields[entry.name ?? ""])]));
    }
  }
  if (/^u?int\d*$/.test(parameter.type)) {
    if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
    if (typeof value === "string" && /^-?\d+$/.test(value)) return BigInt(value);
    throw new Error("Enter integer arguments as numbers or quoted decimal strings for large values.");
  }
  return value;
}

export function ChainDeployment({ chain, projectId, artifactHash }: { chain: NewChain; projectId: string; artifactHash: string }) {
  if (chain === "solana") return <SolanaDeployment projectId={projectId} artifactHash={artifactHash} />;
  return <ContractPublish chain={chain} projectId={projectId} artifactHash={artifactHash} />;
}

function ContractPublish({ chain, projectId, artifactHash }: { chain: "evm" | "sui"; projectId: string; artifactHash: string }) {
  const { wallet } = useChainWallet();
  const [args, setArgs] = useState("[]");
  const [target, setTarget] = useState(evmNetworks[0]);
  const [review, setReview] = useState<Review | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<{ hash: string; explorer: string; address?: string } | null>(null);
  const connected = wallet?.chain === chain;
  const approved = connected && review?.address === wallet.address && review.args === args && review.network === target.id;

  async function run(send: boolean) {
    if (!wallet || wallet.chain !== chain || (send && !approved) || working || submitted) return;
    setWorking(true);
    setError("");
    if (!send) setReview(null);
    try {
      const bytes = await verifiedArtifact(projectId, artifactHash);
      const artifact = JSON.parse(new TextDecoder().decode(bytes)) as EvmArtifact | SuiArtifact;
      if (wallet.chain === "evm" && "abi" in artifact) {
        const client = createPublicClient({ chain: target, transport: http() });
        const sender = wallet.address;
        if (!isAddress(sender)) throw new Error("Reconnect your Ethereum wallet.");
        const parameters = artifact.abi.find((item) => item.type === "constructor")?.inputs ?? [];
        const values: unknown = JSON.parse(args);
        if (!Array.isArray(values) || parameters.length !== values.length) {
          throw new Error(`Enter ${parameters.length} constructor arguments as a JSON array.`);
        }
        const data = encodeDeployData({ abi: artifact.abi, bytecode: artifact.bytecode, args: parameters.map((parameter, index) => convertArgument(parameter, values[index])) });
        const gas = await client.estimateGas({ account: sender, data });
        if (!send) {
          setReview({ address: sender, args, network: target.id, gas });
          return;
        }
        const signer = createWalletClient({ chain: target, transport: custom(wallet.provider) });
        if (await signer.getChainId() !== target.id) await signer.switchChain({ id: target.id });
        const active = await signer.getAddresses();
        if (await signer.getChainId() !== target.id || !active.some((address) => address.toLowerCase() === sender.toLowerCase())) {
          throw new Error(`Select the connected account on ${target.name} and try again.`);
        }
        const hash = await signer.sendTransaction({ account: sender, data });
        const explorer = `${target.blockExplorers.default.url}/tx/${hash}`;
        setSubmitted({ hash, explorer });
        const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
        if (receipt.status !== "success" || !receipt.contractAddress) throw new Error("The transaction did not deploy a contract. Check its receipt for details.");
        setSubmitted({ hash, explorer, address: receipt.contractAddress });
      } else if (wallet.chain === "sui" && "modules" in artifact) {
        const tx = new Transaction();
        const [upgradeCap] = tx.publish({ modules: artifact.modules, dependencies: artifact.dependencies });
        tx.transferObjects([upgradeCap], wallet.address);
        tx.setSender(wallet.address);
        const client = wallet.kit.getClient("testnet");
        const simulation = await client.core.simulateTransaction({ transaction: tx });
        if (simulation.$kind === "FailedTransaction") throw new Error("Sui rejected the publish simulation. Check your Testnet balance and package dependencies.");
        if (!send) {
          setReview({ address: wallet.address, args, network: target.id });
          return;
        }
        const result = await wallet.kit.signAndExecuteTransaction({ transaction: tx, network: "testnet" });
        const executed = result.Transaction ?? result.FailedTransaction;
        if (!executed) throw new Error("The wallet did not return a transaction receipt.");
        setSubmitted({ hash: executed.digest, explorer: `https://suiscan.xyz/testnet/tx/${executed.digest}` });
        if (result.$kind === "FailedTransaction") throw new Error("Sui did not publish the package. Check the transaction receipt for details.");
      } else {
        throw new Error("This artifact does not belong to the connected wallet's chain.");
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "The deployment could not continue.");
    } finally {
      setWorking(false);
    }
  }

  return <section className="grid gap-3 border-t border-[#498b8a]/25 p-4 text-sm">
    <h2 className="font-semibold">Deploy to {chain === "sui" ? chains.sui.network : "an EVM test network"}</h2>
    {chain === "evm" && <label className="grid gap-1">Network
      <select disabled={working || !!submitted} className="rounded-md border p-2" value={target.id} onChange={(event) => {
        setTarget(evmNetworks.find((network) => network.id === Number(event.target.value)) ?? sepolia);
        setReview(null);
      }}>
        {evmNetworks.map((network) => <option key={network.id} value={network.id}>{network.name}</option>)}
      </select>
    </label>}
    {chain === "evm" && <label className="grid gap-1">Constructor arguments · JSON array
      <Textarea className="font-mono" value={args} disabled={working || !!submitted} onChange={(event) => { setArgs(event.target.value); setReview(null); }} />
    </label>}
    {chain === "sui" && <p className="text-neutral-300">Your connected wallet will receive the package’s upgrade capability.</p>}
    {!connected && <p className="text-neutral-300">Connect a {chains[chain].name} wallet to review deployment.</p>}
    {approved && <p role="status">Deployment check passed{review.gas ? ` · estimated gas ${review.gas.toLocaleString()}` : ""}.</p>}
    {!submitted && <div className="flex flex-wrap gap-2">
      <Button disabled={!connected || working} onClick={() => void run(false)}>{working ? "Working…" : "Check deployment"}</Button>
      <Button variant="primary" disabled={!approved || working} onClick={() => void run(true)}>Sign and deploy</Button>
    </div>}
    {submitted && <p className="break-all">
      {submitted.address && <span className="block">Contract address {submitted.address}</span>}
      <a className="underline" href={submitted.explorer} target="_blank" rel="noreferrer">View transaction ↗</a>
    </p>}
    {error && <p role="alert" className="wrap-anywhere text-amber-200">{error}</p>}
  </section>;
}
