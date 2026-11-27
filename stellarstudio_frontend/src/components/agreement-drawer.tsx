"use client";

import React, { useState } from "react";
import { X, ExternalLink, Copy, Check, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Agreement } from "@/types";
import { StatusBadge } from "./status-badge";

interface AgreementDrawerProps {
  agreement: Agreement | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (id: string) => void;
  onRelease: (id: string) => void;
}

export function AgreementDrawer({
  agreement,
  isOpen,
  onClose,
  onApprove,
  onRelease,
}: AgreementDrawerProps) {
  const [copiedHash, setCopiedHash] = useState(false);

  if (!isOpen || !agreement) return null;

  const handleCopyHash = () => {
    navigator.clipboard.writeText(agreement.txHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1500);
  };

  const formattedAmount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(agreement.amount);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="absolute inset-y-0 right-0 flex max-w-full pl-10">
        <div className="w-screen max-w-md border-l border-white/[0.08] bg-[#0A0A0A] p-6 shadow-2xl flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <span className="font-mono text-[11px] text-[#888888] tabular-nums">
                  {agreement.vaultId}
                </span>
                <h3 className="text-base font-medium tracking-tight text-[#EDEDED] mt-0.5">
                  {agreement.title}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="rounded-md p-1.5 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111111] p-4">
                <div>
                  <span className="text-xs text-[#888888]">Escrow Value</span>
                  <div className="text-xl font-medium font-mono text-[#EDEDED] tabular-nums mt-0.5">
                    {formattedAmount}
                  </div>
                </div>
                <StatusBadge status={agreement.status} />
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Agreement Details
                </h4>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-white/[0.04]">
                    <span className="text-[#888888]">Counterparty</span>
                    <span className="font-medium text-[#EDEDED]">{agreement.counterpartyName}</span>
                  </div>

                  <div className="flex justify-between py-1.5 border-b border-white/[0.04]">
                    <span className="text-[#888888]">Account Identifier</span>
                    <span className="font-mono text-[#EDEDED] tabular-nums">{agreement.counterpartyAddress}</span>
                  </div>

                  <div className="flex justify-between py-1.5 border-b border-white/[0.04]">
                    <span className="text-[#888888]">Vault Created</span>
                    <span className="font-mono text-neutral-300 tabular-nums">{agreement.createdAt}</span>
                  </div>

                  {agreement.settledAt && (
                    <div className="flex justify-between py-1.5 border-b border-white/[0.04]">
                      <span className="text-[#888888]">Settled At</span>
                      <span className="font-mono text-emerald-400 tabular-nums">{agreement.settledAt}</span>
                    </div>
                  )}

                  <div className="flex justify-between py-1.5 border-b border-white/[0.04]">
                    <span className="text-[#888888]">Verification Method</span>
                    <span className="text-neutral-300">{agreement.verificationMethod}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Milestone Criteria
                </h4>
                <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3 text-xs leading-relaxed text-neutral-300">
                  {agreement.milestoneDescription}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Network Settlement Receipt
                </h4>
                <div className="rounded-lg border border-white/[0.08] bg-[#111111] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#888888]">Transaction Hash</span>
                    <button
                      onClick={handleCopyHash}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-400 hover:text-white transition-colors"
                    >
                      {copiedHash ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="font-mono text-[11px] text-neutral-400 break-all bg-black/40 p-2 rounded border border-white/[0.04]">
                    {agreement.txHash}
                  </div>

                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${agreement.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition-colors pt-1"
                  >
                    <span>Inspect Public Ledger Proof</span>
                    <ExternalLink className="h-3.5 w-3.5 text-neutral-400" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-white/[0.08] space-y-3">
            {agreement.status !== "Settled" ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => onApprove(agreement.id)}
                  disabled={agreement.status === "Pending"}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-neutral-200 hover:bg-white/[0.08] transition-colors disabled:opacity-40"
                >
                  {agreement.status === "Pending" ? "Approved" : "Approve Milestone"}
                </button>
                <button
                  onClick={() => onRelease(agreement.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-medium text-black hover:bg-neutral-200 transition-colors"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Release Funds</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] py-2.5 text-xs text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                <span>Vault fully settled and disbursed</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
