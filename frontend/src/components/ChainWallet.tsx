"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { isAddress, type EIP1193Provider } from "viem";
import { getWallets } from "@wallet-standard/app";
import { useChainWallet } from "@/context/ChainWalletContext";
import { chains, type NewChain } from "@/services/chains";
import { Button } from "@/components/ui/button";

type WalletChoice = { id: string; name: string; connect: () => Promise<void> };
type InjectedWallet = { info: { uuid: string; name: string }; provider: EIP1193Provider };
type StandardAccount = { address: string; chains: readonly string[] };
type StandardConnect = { connect: () => Promise<{ accounts: readonly StandardAccount[] }> };
type StandardDisconnect = { disconnect: () => Promise<void> };
type StandardEvents = { on: (event: "change", listener: (change: { accounts?: readonly StandardAccount[] }) => void) => () => void };
type SolanaSign = { signTransaction: (...inputs: { account: StandardAccount; transaction: Uint8Array; chain: "solana:devnet" }[]) => Promise<readonly { signedTransaction: Uint8Array }[]> };

const walletHelp = {
  solana: "Install a Solana wallet such as Phantom, Solflare, Backpack or another Wallet Standard wallet. Enable Devnet in the wallet.",
  sui: "Install Slush or another compatible Sui wallet, then select Testnet in the wallet.",
  evm: "Install MetaMask, Rabby, Coinbase Wallet or another injected Ethereum wallet.",
};

export function ChainWallet({ chain }: { chain: NewChain }) {
  const { wallet, setWallet } = useChainWallet();
  const connected = wallet?.chain === chain ? wallet : null;
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [choices, setChoices] = useState<WalletChoice[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || connected) return;
    let dispose = () => {};
    let pending = true;
    async function replaceConnection() {
      await wallet?.disconnect();
      setWallet(null);
    }
    if (chain === "evm") {
      const choices = new Map<string, WalletChoice>();
      function add(id: string, name: string, provider: EIP1193Provider) {
        if (!provider || typeof provider.request !== "function") return;
        choices.set(id, { id, name, connect: async () => {
          await replaceConnection();
          const [address] = await provider.request({ method: "eth_requestAccounts" });
          if (!address || !isAddress(address)) throw new Error("Choose an account in your wallet.");
          const accountChanged = (accounts: string[]) => {
            if (!accounts.some((account) => account.toLowerCase() === address.toLowerCase())) {
              reset();
              setWallet(null);
            }
          };
          const disconnected = () => { reset(); setWallet(null); };
          const reset = () => {
            provider.removeListener?.("accountsChanged", accountChanged);
            provider.removeListener?.("disconnect", disconnected);
          };
          provider.on?.("accountsChanged", accountChanged);
          provider.on?.("disconnect", disconnected);
          setWallet({ chain: "evm", address, name, provider, disconnect: reset });
        } });
        setChoices([...choices.values()]);
      }
      function announced(event: Event) {
        const { info, provider } = (event as CustomEvent<InjectedWallet>).detail ?? {};
        if (!info?.uuid || !info.name) return;
        choices.delete("injected");
        add(info.uuid, info.name, provider);
      }
      const injected = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
      if (injected) add("injected", "Browser wallet", injected);
      window.addEventListener("eip6963:announceProvider", announced);
      window.dispatchEvent(new Event("eip6963:requestProvider"));
      dispose = () => window.removeEventListener("eip6963:announceProvider", announced);
    } else if (chain === "solana") {
      const registry = getWallets();
      function refresh() {
        const options = registry.get().filter((entry) => entry.chains.some((network) => network.startsWith("solana:")) && entry.features["standard:connect"]);
        setChoices(options.map((entry) => ({ id: entry.name, name: entry.name, connect: async () => {
          await replaceConnection();
          const { accounts } = await (entry.features["standard:connect"] as StandardConnect).connect();
          const account = accounts.find((account) => account.chains.includes("solana:devnet")) ?? accounts.find((account) => account.chains.some((network) => network.startsWith("solana:")));
          if (!account) throw new Error("Choose a Solana account in your wallet.");
          const events = entry.features["standard:events"] as StandardEvents | undefined;
          const sign = entry.features["solana:signTransaction"] as SolanaSign | undefined;
          const signTransactions = sign ? async (transactions: Uint8Array[]) => {
            const signed = await sign.signTransaction(...transactions.map((transaction) => ({ account, transaction, chain: "solana:devnet" as const })));
            return signed.map((result) => result.signedTransaction);
          } : undefined;
          const unsubscribe = events?.on("change", ({ accounts }) => {
            if (accounts && !accounts.some((next) => next.address === account.address)) {
              unsubscribe?.();
              setWallet(null);
            }
          });
          setWallet({ chain: "solana", address: account.address, name: entry.name, onDevnet: account.chains.includes("solana:devnet"), signTransactions, disconnect: async () => {
            unsubscribe?.();
            await (entry.features["standard:disconnect"] as StandardDisconnect | undefined)?.disconnect();
          } });
        } })));
      }
      refresh();
      const unregister = registry.on("register", refresh);
      const remove = registry.on("unregister", refresh);
      dispose = () => { unregister(); remove(); };
    } else {
      void Promise.all([import("@mysten/dapp-kit-core"), import("@mysten/sui/grpc")]).then(([{ createDAppKit }, { SuiGrpcClient }]) => {
        if (!pending) return;
        const kit = createDAppKit({ networks: ["testnet"] as ["testnet"], autoConnect: false, createClient: (network) => new SuiGrpcClient({ network, baseUrl: "https://fullnode.testnet.sui.io:443" }) });
        dispose = kit.stores.$wallets.subscribe((entries) => setChoices(entries.map((entry) => ({
          id: entry.name, name: entry.name, connect: async () => {
            await replaceConnection();
            await kit.connectWallet({ wallet: entry });
            const { account } = kit.stores.$connection.get();
            if (!account?.chains.includes("sui:testnet")) {
              await kit.disconnectWallet();
              throw new Error("Choose a Sui Testnet account in your wallet.");
            }
            const unsubscribe = kit.stores.$connection.listen((connection) => {
              if (connection.status !== "connected" || connection.account.address !== account.address) {
                unsubscribe();
                setWallet(null);
              }
            });
            setWallet({ chain: "sui", address: account.address, name: entry.name, kit, disconnect: async () => {
              unsubscribe();
              await kit.disconnectWallet();
            } });
          },
        }))));
      }).catch(() => { if (pending) setError("Sui wallet discovery could not start."); });
    }
    return () => { pending = false; dispose(); };
  }, [chain, connected, open, setWallet, wallet]);

  async function connect(choice: WalletChoice) {
    setWorking(true);
    setError("");
    try {
      await choice.connect();
      setOpen(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The wallet did not connect.");
    } finally {
      setWorking(false);
    }
  }

  return <>
    <Button variant="primary" disabled={working} aria-expanded={open} onClick={() => { setError(""); setChoices([]); setOpen(!open); }}>
      <Wallet size={15} /> {working ? "Connecting…" : connected ? `${connected.address.slice(0, 5)}…${connected.address.slice(-4)}` : "Connect wallet"}
    </Button>
    {open && <div className="studio-glass absolute right-0 top-[calc(100%+8px)] z-30 grid w-[min(300px,85vw)] gap-2 rounded-xl border border-[#498b8a]/50 bg-[#101f22]/95 p-3.5 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm">{connected?.name ?? `${chains[chain].name} wallets`}</strong>
        <button type="button" aria-label="Close wallet menu" onClick={() => setOpen(false)}>✕</button>
      </div>
      {connected ? <>
        <p className="break-all font-mono text-xs text-neutral-300">{connected.address}</p>
        {connected.chain === "solana" && !connected.onDevnet && <p className="text-xs text-amber-200">Enable Devnet in your wallet before signing a Devnet transaction.</p>}
        <Button onClick={() => { void connected.disconnect(); setWallet(null); setOpen(false); }}>Disconnect</Button>
      </> : <>
        {choices.map((choice) => <Button key={choice.id} onClick={() => void connect(choice)} disabled={working}>{choice.name}</Button>)}
        {!choices.length && <p className="text-xs leading-relaxed text-neutral-300">{walletHelp[chain]}</p>}
      </>}
      {error && <p role="alert" className="text-xs text-amber-200">{error}</p>}
    </div>}
  </>;
}
