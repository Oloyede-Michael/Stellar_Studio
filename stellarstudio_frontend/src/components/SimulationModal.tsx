"use client";

import React, { useState, useEffect } from "react";
import { X, Check, CheckCircle2, ShieldCheck, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { GeneratedApp, SimulationPreview } from "@/types/studio";
import { studioService } from "@/services/studioService";

interface SimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  app: GeneratedApp;
  walletAddress: string;
  onSuccess: (txHash: string, updatedBalance: number) => void;
}

export function SimulationModal({
  isOpen,
  onClose,
  app,
  walletAddress,
  onSuccess,
}: SimulationModalProps) {
  const [simulation, setSimulation] = useState<SimulationPreview | null>(null);
  const [simulating, setSimulating] = useState(true);
  const [signingStatus, setSigningStatus] = useState<"idle" | "signing" | "success">("idle");

  useEffect(() => {
    if (!isOpen) {
      setSimulation(null);
      setSigningStatus("idle");
      return;
    }

    setSimulating(true);
    studioService.simulateTransaction(walletAddress, app).then((res) => {
      setSimulation(res);
      setSimulating(false);
    });
  }, [isOpen, walletAddress, app]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setSigningStatus("signing");
    try {
      const res = await studioService.submitTransaction(walletAddress, app);
      setSigningStatus("success");
      setTimeout(() => {
        onSuccess(res.txHash, res.updatedBalance);
        onClose();
        setSigningStatus("idle");
      }, 700);
    } catch {
      setSigningStatus("idle");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-xl border border-white/[0.08] bg-[#0A0A0A] p-6 shadow-2xl spotlight-card">
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
              <ShieldCheck className="h-3.5 w-3.5 text-neutral-300" />
            </div>
            <h3 className="text-sm font-medium tracking-tight text-[#EDEDED]">
              Pre-Transaction Simulation
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={signingStatus === "signing"}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {simulating ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
            <span className="text-xs font-mono text-[#888888]">
              Executing Soroban RPC simulation...
            </span>
          </div>
        ) : simulation ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg border border-white/[0.08] bg-[#111111] p-3.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888]">
                What Will Happen
              </span>
              <p className="mt-1 text-xs text-[#EDEDED] leading-relaxed">
                {simulation.plainEnglishSummary}
              </p>
            </div>

            <div className="space-y-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Contract Called</span>
                <span className="font-mono text-neutral-300 tabular-nums">
                  {simulation.contractId} ({simulation.functionName})
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Simulation Status</span>
                {simulation.passed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                    <span>Simulation Passed</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/[0.08] px-2 py-0.5 text-[11px] font-medium text-red-400">
                    <AlertCircle className="h-3 w-3" />
                    <span>{simulation.errorReason || "Simulation Failed"}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Balance Delta</span>
                <span className="font-mono text-neutral-300 tabular-nums">
                  {simulation.balanceDelta}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Estimated Fee</span>
                <span className="font-mono text-neutral-300 tabular-nums">
                  {simulation.estimatedFeeXlm}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Authorization</span>
                <span className="text-neutral-300">Biometric Passkey Signature</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-mono text-[#888888]">
                Stellar Testnet RPC Node
              </span>
              <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                <Check className="h-3 w-3" />
                <span>Zero Authorization Drift</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={onClose}
                disabled={signingStatus !== "idle"}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/[0.08] transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={signingStatus !== "idle" || !simulation.passed}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-neutral-200 transition-colors disabled:opacity-40"
              >
                {signingStatus === "idle" && (
                  <>
                    <span>Confirm & Sign</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
                {signingStatus === "signing" && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Signing with Passkey...</span>
                  </>
                )}
                {signingStatus === "success" && (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-black" />
                    <span>Executed & Published</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
