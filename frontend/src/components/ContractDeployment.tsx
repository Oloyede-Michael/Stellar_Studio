"use client";

import { useRef, useState } from "react";
import {
  Address,
  BASE_FEE,
  contract,
  Networks,
  Operation,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { useWallet } from "@/context/WalletContext";
import { testnetRpc } from "@/services/stellarTools";

type Kind = "upload" | "create";
type Review = { kind: Kind; transaction: Transaction; account: string };
type Pending = { kind: Kind; hash: string };
type Progress = {
  uploaded: boolean;
  pending: Pending | null;
  constructorValues: string;
  receipt: { hash: string; contractId: string } | null;
};
const initial: Progress = { uploaded: false, pending: null, constructorValues: "{}", receipt: null };

function savedProgress(key: string): Progress {
  try {
    const saved = sessionStorage.getItem(key);
    return saved ? { ...initial, ...JSON.parse(saved) } : initial;
  } catch {
    return initial;
  }
}

/* ─── Shared class strings ──────────────────────────────────────────────── */
const btn =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";
const btnPrimary =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55";
const input =
  "py-[8px] px-[9px] border border-[#3b3048] rounded-lg bg-[#0e0b14] text-[#f1edf7] text-[13px]";

export function ContractDeployment({
  projectId,
  artifactHash,
}: {
  projectId: string;
  artifactHash: string;
}) {
  const { walletAddress, onTestnet, signTestnetTransaction } = useWallet();
  const storageKey = `stella-deploy:${projectId}:${artifactHash}`;
  const [progress, setProgress] = useState(() => savedProgress(storageKey));
  const latestProgress = useRef(progress);
  const { uploaded, pending, constructorValues, receipt } = progress;
  const [wasm, setWasm] = useState<Uint8Array<ArrayBuffer> | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function updateProgress(changes: Partial<Progress>) {
    const next = { ...latestProgress.current, ...changes };
    latestProgress.current = next;
    setProgress(next);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Keep in-memory progress. */
    }
  }

  async function verifiedArtifact() {
    if (wasm) return wasm;
    const response = await fetch(`/studio-api/projects/${projectId}/wasm`);
    if (!response.ok) throw new Error("Build and test the current project first.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hex = Array.from(digest, (part) =>
      part.toString(16).padStart(2, "0"),
    ).join("");
    if (hex !== artifactHash) throw new Error("This artifact changed. Refresh the project.");
    setWasm(bytes);
    return bytes;
  }

  async function prepare(kind: Kind) {
    if (!walletAddress || !onTestnet) return;
    setBusy(true);
    setError("");
    try {
      let operation;
      if (kind === "upload") {
        const bytes = await verifiedArtifact();
        const spec = contract.Spec.fromWasm(bytes);
        const constructor = spec
          .funcs()
          .find((fn) => fn.name.toString() === "__constructor");
        updateProgress({
          constructorValues: JSON.stringify(
            Object.fromEntries(
              (constructor?.inputs ?? []).map((param) => {
                const name = param.name.toString();
                return [name, name === "owner" ? walletAddress : null];
              }),
            ),
            null,
            2,
          ),
        });
        operation = Operation.uploadContractWasm({ wasm: bytes });
      } else {
        if (!uploaded) throw new Error("Confirm the Wasm upload first.");
        const spec = contract.Spec.fromWasm(await verifiedArtifact());
        const hasConstructor = spec
          .funcs()
          .some((fn) => fn.name.toString() === "__constructor");
        const args: unknown = JSON.parse(constructorValues);
        if (!args || typeof args !== "object" || Array.isArray(args))
          throw new Error("Enter a JSON object for constructor arguments.");
        operation = Operation.createCustomContract({
          address: new Address(walletAddress),
          wasmHash: Uint8Array.from(
            artifactHash.match(/.{2}/g) ?? [],
            (part) => Number.parseInt(part, 16),
          ),
          constructorArgs: hasConstructor
            ? spec.funcArgsToScVals("__constructor", args)
            : [],
        });
      }
      const account = await testnetRpc.getAccount(walletAddress);
      const draft = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(operation)
        .setTimeout(180)
        .build();
      const transaction = await testnetRpc.prepareTransaction(draft);
      setReview({ kind, transaction, account: walletAddress });
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Testnet preparation failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm(transaction: Pending) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await testnetRpc.getTransaction(transaction.hash);
      if (response.status === "SUCCESS") {
        if (transaction.kind === "upload")
          updateProgress({ pending: null, uploaded: true });
        else {
          if (!response.returnValue)
            throw new Error(
              "The transaction confirmed. Open it to find the contract ID.",
            );
          updateProgress({
            pending: null,
            receipt: {
              hash: transaction.hash,
              contractId: Address.fromScVal(response.returnValue).toString(),
            },
          });
        }
        return;
      }
      if (response.status === "FAILED") {
        updateProgress({ pending: null });
        throw new Error("The transaction failed on Testnet.");
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    setError(
      "Confirmation is pending. Check the existing transaction before trying again.",
    );
  }

  async function sign() {
    if (!review || !onTestnet || review.account !== walletAddress) return;
    setBusy(true);
    setError("");
    try {
      const signed = new Transaction(
        await signTestnetTransaction(
          review.transaction.toXDR(),
          review.account,
        ),
        Networks.TESTNET,
      );
      const hash = Array.from(signed.hash(), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const transaction = { kind: review.kind, hash };
      updateProgress({ pending: transaction });
      setReview(null);
      const response = await testnetRpc.sendTransaction(signed);
      if (response.status === "ERROR") {
        updateProgress({ pending: null });
        throw new Error(
          "Testnet rejected the transaction. Prepare it again to refresh network state.",
        );
      }
      await confirm(transaction);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Signing or submission failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function checkPending() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      await confirm(pending);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Confirmation is unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    /* studio-deployment */
    <section className="mt-[15px] p-[17px] min-w-0 border border-[#302739] rounded-xl bg-[#110e17]">
      {/* studio-deployment h3 */}
      <h3 className="mb-[9px] text-[15px] font-[650]">Deploy to Testnet</h3>

      {receipt ? (
        <div className="space-y-2">
          <p>Contract confirmed</p>
          <a
            className="break-all text-violet-300"
            href={`https://lab.stellar.org/r/testnet/contract/${receipt.contractId}`}
            target="_blank"
            rel="noreferrer"
          >
            {receipt.contractId}
          </a>
          <p className="break-all text-xs text-neutral-400">
            Transaction {receipt.hash}
          </p>
        </div>
      ) : pending ? (
        <div className="space-y-3">
          <p className="break-all text-xs text-neutral-400">
            Transaction {pending.hash}
          </p>
          <button className={btn} disabled={busy} onClick={checkPending}>
            Check confirmation
          </button>
        </div>
      ) : review ? (
        <div className="space-y-3">
          <p>
            {review.kind === "upload"
              ? "Upload the verified Wasm"
              : "Create the contract instance"}{" "}
            · {Number(review.transaction.fee) / 10_000_000} XLM maximum fee
          </p>
          {review.kind === "create" && (
            <pre className="whitespace-pre-wrap break-all text-xs text-neutral-400">
              {constructorValues}
            </pre>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              className={btnPrimary}
              disabled={busy || !onTestnet || review.account !== walletAddress}
              onClick={sign}
            >
              Approve in wallet
            </button>
            <button className={btn} disabled={busy} onClick={() => setReview(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : uploaded ? (
        <div className="space-y-3">
          <label className="block" htmlFor="constructor">
            Constructor arguments
          </label>
          <textarea
            className={`${input} w-full font-mono`}
            id="constructor"
            rows={3}
            value={constructorValues}
            onChange={(event) =>
              updateProgress({ constructorValues: event.target.value })
            }
          />
          <button
            className={btn}
            disabled={busy || !onTestnet}
            onClick={() => prepare("create")}
          >
            Simulate instance creation
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p>Review the upload and instance transactions. Your wallet approves each one.</p>
          <button
            className={btn}
            disabled={busy || !walletAddress || !onTestnet}
            onClick={() => prepare("upload")}
          >
            {busy ? "Simulating…" : "Simulate Wasm upload"}
          </button>
        </div>
      )}

      {!onTestnet && !receipt && (
        <p className="mt-2 text-amber-300">
          Connect a wallet on Stellar Testnet to sign.
        </p>
      )}
      {/* studio-deployment p */}
      {error && (
        <p className="mt-2 text-rose-300" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
