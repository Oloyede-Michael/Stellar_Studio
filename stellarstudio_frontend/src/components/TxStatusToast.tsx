"use client";

import React, { useState } from "react";
import { Check, Loader2, ExternalLink, X, Copy } from "lucide-react";

export type TxStage = 1 | 2 | 3 | 4;

interface TxStatusToastProps {
  isOpen: boolean;
  currentStage: TxStage;
  txHash: string | null;
  onClose: () => void;
}

export function TxStatusToast({
  isOpen,
  currentStage,
  txHash,
  onClose,
}: TxStatusToastProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const stages = [
    { id: 1, label: "Simulating on Stellar RPC" },
    { id: 2, label: "Waiting for Wallet Signature" },
    { id: 3, label: "Confirming on Ledger" },
    { id: 4, label: "Confirmed" },
  ];

  const handleCopyHash = () => {
    if (!txHash) return;
    navigator.clipboard.writeText(txHash);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const truncatedHash = txHash
    ? `${txHash.substring(0, 8)}...${txHash.substring(txHash.length - 8)}`
    : "";

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 sm:w-80 z-50 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#0A0A0A] p-4 shadow-2xl spotlight-card animate-in slide-in-from-bottom-3 duration-200">
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              currentStage === 4 ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
            }`}
          />
          <span className="text-xs font-medium tracking-tight text-[#EDEDED]">
            {currentStage === 4 ? "Transaction Confirmed" : "Processing Transaction"}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
          aria-label="Close"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3.5 space-y-2.5">
        {stages.map((stage) => {
          const isDone = currentStage > stage.id || currentStage === 4;
          const isCurrent = currentStage === stage.id && currentStage !== 4;
          const isPending = currentStage < stage.id;

          return (
            <div key={stage.id} className="flex items-center gap-2.5 text-xs">
              {isDone ? (
                <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </div>
              ) : isCurrent ? (
                <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                </div>
              ) : (
                <div className="h-1.5 w-1.5 rounded-full bg-neutral-700 ml-1.5 mr-1 shrink-0" />
              )}

              <span
                className={`${
                  isDone
                    ? "text-[#EDEDED]"
                    : isCurrent
                    ? "text-white font-medium"
                    : "text-neutral-600"
                }`}
              >
                {stage.id}. {stage.label}
              </span>
            </div>
          );
        })}
      </div>

      {currentStage === 4 && txHash && (
        <div className="mt-4 pt-3 border-t border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400">
            <span>TX: {truncatedHash}</span>
            <button
              onClick={handleCopyHash}
              className="hover:text-white transition-colors flex items-center gap-1"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>

          <a
            href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] py-1.5 text-xs font-medium text-neutral-200 hover:bg-white/[0.08] transition-colors"
          >
            <span>View on Stellar Expert Explorer</span>
            <ExternalLink className="h-3 w-3 text-neutral-400" />
          </a>
        </div>
      )}
    </div>
  );
}
