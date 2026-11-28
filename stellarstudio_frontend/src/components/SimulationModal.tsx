"use client";

import React, { useState, useEffect } from "react";
import { X, Check, ShieldCheck, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { GeneratedApp, SimulationPreview } from "@/types/studio";
import { studioService } from "@/services/studioService";

interface SimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  app: GeneratedApp;
  walletAddress: string;
  onConfirmExecution: (app: GeneratedApp) => void;
}

export function SimulationModal({
  isOpen,
  onClose,
  app,
  walletAddress,
  onConfirmExecution,
}: SimulationModalProps) {
  const [simulation, setSimulation] = useState<SimulationPreview | null>(null);
  const [simulating, setSimulating] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      setSimulation(null);
      return;
    }

    setSimulating(true);
    studioService.simulateTransaction(walletAddress, app).then((res) => {
      setSimulation(res);
      setSimulating(false);
    });
  }, [isOpen, walletAddress, app]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    onClose();
    onConfirmExecution(app);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-xl border border-white/8 bg-[#0A0A0A] p-4 sm:p-6 shadow-2xl spotlight-card">
        <div className="flex items-center justify-between pb-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-white/4">
              <ShieldCheck className="h-3.5 w-3.5 text-neutral-300" />
            </div>
            <h3 className="text-sm font-medium tracking-tight text-[#EDEDED]">
              Pre-Transaction Simulation
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-white/5 hover:text-white transition-colors"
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
            <div className="rounded-lg border border-white/8 bg-[#111111] p-3.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888]">
                What Will Happen
              </span>
              <p className="mt-1 text-xs text-[#EDEDED] leading-relaxed">
                {simulation.plainEnglishSummary}
              </p>
            </div>

            <div className="space-y-2.5 rounded-lg border border-white/6 bg-white/2 p-3.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-[#888888] shrink-0">Contract Called</span>
                <span
                  className="font-mono text-neutral-300 tabular-nums break-all sm:break-normal sm:truncate sm:max-w-[220px]"
                  title={`${simulation.contractId} (${simulation.functionName})`}
                >
                  {simulation.contractId.substring(0, 8)}...{simulation.contractId.substring(simulation.contractId.length - 8)} ({simulation.functionName})
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#888888]">Simulation Status</span>
                {simulation.passed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/8 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                    <span>Simulation Passed</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/8 px-2 py-0.5 text-[11px] font-medium text-red-400">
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

            <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
              <span className="text-[11px] font-mono text-[#888888]">
                Stellar Testnet RPC Node
              </span>
              <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                <Check className="h-3 w-3" />
                <span>Zero Authorization Drift</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-white/8">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none justify-center rounded-lg border border-white/10 bg-white/4 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/8 transition-colors text-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!simulation.passed}
                className="flex-1 sm:flex-none justify-center inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-neutral-200 transition-colors disabled:opacity-40 text-center"
              >
                <span>Confirm & Sign</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
