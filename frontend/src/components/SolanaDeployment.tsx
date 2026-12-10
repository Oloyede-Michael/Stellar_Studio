"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useChainWallet } from "@/context/ChainWalletContext";
import { publishSolana, releaseSolanaBuffer, reviewSolana, solanaDevnet } from "@/services/solanaDeployment";
import { verifiedArtifact } from "@/services/verifiedArtifact";

type Upload = Parameters<typeof publishSolana>[4];

export function SolanaDeployment({ projectId, artifactHash }: { projectId: string; artifactHash: string }) {
  const { wallet } = useChainWallet();
  const connected = wallet?.chain === "solana" ? wallet : null;
  const key = `chainwork-solana:${projectId}:${artifactHash}:${connected?.address ?? ""}`;
  const [review, setReview] = useState<(Awaited<ReturnType<typeof reviewSolana>> & { address: string }) | null>(null);
  const [working, setWorking] = useState(false);
  const [activity, setActivity] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ address: string; signature?: string } | null>(null);
  const [upload, setUpload] = useState<Upload>({});

  async function run(action: "review" | "publish" | "close") {
    if (!connected?.onDevnet || !connected.signTransactions || working || result) return;
    if (action === "publish" && review?.address !== connected.address) return;
    setWorking(true);
    setError("");
    setActivity(action === "review" ? "Checking the program and Devnet balance" : "Connecting to Solana Devnet");
    try {
      const rpc = solanaDevnet();
      if (!(await rpc.getGenesisHash()).startsWith("EtWTRABZaYq6iMfeYKouRu166VU2xqa1")) throw new Error("The configured RPC is not on Solana Devnet.");
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "{}") as Upload;
      const save = (upload: Upload) => { sessionStorage.setItem(key, JSON.stringify(upload)); setUpload(upload); };
      setUpload(saved);
      if (action === "close") {
        await releaseSolanaBuffer(rpc, connected.address, connected.signTransactions, saved);
        save({});
        setActivity("Upload buffer closed");
        return;
      }
      const bytes = await verifiedArtifact(projectId, artifactHash);
      if (action === "review") {
        setReview({ ...await reviewSolana(rpc, connected.address, bytes.byteLength), address: connected.address });
        setActivity("");
        return;
      }
      setResult(await publishSolana(rpc, connected.address, connected.signTransactions, new Uint8Array(bytes), saved, save, setActivity));
      setActivity("Program deployed on Solana Devnet");
    } catch (error) {
      setActivity("");
      setError(error instanceof Error ? error.message : "Solana deployment could not continue.");
    } finally {
      setWorking(false);
    }
  }

  const checked = connected && review?.address === connected.address ? review : null;
  const canSign = connected?.onDevnet && !!connected.signTransactions;
  const requiredBalance = checked ? checked.buffer + checked.data + checked.program + checked.transactions * 5_000 : 0;

  return <section className="grid gap-3 border-t border-[#498b8a]/25 p-4 text-sm">
    <h2 className="font-semibold">Deploy to Solana Devnet</h2>
    <p className="text-neutral-300">Your wallet approves the program upload and the final deployment. Larger programs need several approvals.</p>
    {!canSign && <p className="text-neutral-300">Connect a Solana wallet that can sign transactions on Devnet.</p>}
    {checked && !result && <p>Estimated account funding and fees for a new deployment · {(requiredBalance / 1e9).toFixed(4)} SOL. Wallet balance · {(checked.balance / 1e9).toFixed(4)} SOL.</p>}
    {activity && <p role="status">{activity}</p>}
    {error && <p role="alert" className="wrap-anywhere text-amber-200">{error}</p>}
    {result ? <div className="grid gap-2 break-all">
      <p>Program ID {result.address}</p>
      <a className="underline" href={`https://explorer.solana.com/${result.signature ? `tx/${result.signature}` : `address/${result.address}`}?cluster=devnet`} target="_blank" rel="noreferrer">View on Solana Explorer ↗</a>
    </div> : <div className="flex flex-wrap gap-2">
      <Button disabled={!canSign || working} onClick={() => void run("review")}>Check deployment</Button>
      <Button disabled={!canSign || !checked || working} variant="primary" onClick={() => void run("publish")}>
        {upload.buffer ? "Resume deployment" : "Sign and deploy"}
      </Button>
      {upload.buffer && <Button disabled={!canSign || working} onClick={() => void run("close")}>Close upload buffer</Button>}
    </div>}
  </section>;
}
