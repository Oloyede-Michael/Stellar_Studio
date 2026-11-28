"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Check, ShieldCheck, X, Wallet, Loader2, AlertCircle, ArrowRight } from "lucide-react";
import { useWallet } from "@/context/WalletContext";

interface PasskeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "signup" | "signin";
}

export function PasskeyModal({ isOpen, onClose, mode }: PasskeyModalProps) {
  const router = useRouter();
  const { createPasskeyWallet, connectPasskeyWallet, connectFreighterWallet, isConnecting } = useWallet();

  const [activeAction, setActiveAction] = useState<"passkey" | "freighter" | null>(null);
  const [step, setStep] = useState<"idle" | "scanning" | "verified">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) {
      setStep("idle");
      setActiveAction(null);
      setErrorMessage(null);
      return;
    }

    if (mode === "signup") {
      handlePasskeyCreate();
    }
  }, [isOpen, mode]);

  const handlePasskeyCreate = async () => {
    setActiveAction("passkey");
    setStep("scanning");
    setErrorMessage(null);
    try {
      await createPasskeyWallet();
      setStep("verified");
      setTimeout(() => {
        router.push("/dashboard");
      }, 600);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Passkey creation failed");
      setStep("idle");
    }
  };

  const handlePasskeyConnect = async () => {
    setActiveAction("passkey");
    setStep("scanning");
    setErrorMessage(null);
    try {
      await connectPasskeyWallet();
      setStep("verified");
      setTimeout(() => {
        router.push("/dashboard");
      }, 600);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Passkey authentication failed");
      setStep("idle");
    }
  };

  const handleFreighterConnect = async () => {
    setActiveAction("freighter");
    setStep("scanning");
    setErrorMessage(null);
    try {
      await connectFreighterWallet();
      setStep("verified");
      setTimeout(() => {
        router.push("/dashboard");
      }, 600);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not connect to Freighter. Make sure the browser extension is installed."
      );
      setStep("idle");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-sm rounded-xl border border-white/[0.08] bg-[#0A0A0A] p-6 shadow-2xl spotlight-card">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-200 transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#111111]">
            {step === "scanning" ? (
              <>
                {activeAction === "passkey" ? (
                  <Fingerprint className="h-8 w-8 text-white animate-pulse" />
                ) : (
                  <Wallet className="h-8 w-8 text-white animate-pulse" />
                )}
                <span className="absolute inset-0 rounded-2xl border border-white/30 animate-ping opacity-25" />
              </>
            ) : step === "verified" ? (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black animate-in zoom-in-75">
                <Check className="h-5 w-5 stroke-[3]" />
              </div>
            ) : (
              <Fingerprint className="h-8 w-8 text-neutral-300" />
            )}
          </div>

          <h3 className="text-lg font-medium tracking-tight text-[#EDEDED]">
            {step === "scanning"
              ? activeAction === "passkey"
                ? "Touch ID / Windows Hello"
                : "Approve in Freighter"
              : step === "verified"
              ? "Authentication Verified"
              : mode === "signup"
              ? "Creating Passkey Smart Wallet"
              : "Sign in to Stellar Studio"}
          </h3>

          <p className="mt-1.5 text-xs text-[#888888] max-w-xs">
            {step === "scanning"
              ? activeAction === "passkey"
                ? "Scan biometric sensor or use security key to sign"
                : "Confirm the connection prompt in your Freighter extension"
              : step === "verified"
              ? "Access granted. Entering workspace..."
              : "Choose your preferred wallet to authenticate on Stellar Testnet"}
          </p>

          {errorMessage && (
            <div className="mt-4 flex w-full items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/[0.05] p-3 text-left text-xs text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {step === "idle" && mode === "signin" && (
            <div className="mt-6 flex w-full flex-col gap-2.5">
              <button
                onClick={handlePasskeyConnect}
                disabled={isConnecting}
                className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#111111] p-3 text-left transition-colors hover:bg-white/[0.05] disabled:opacity-50"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
                    <Fingerprint className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[#EDEDED]">
                      Passkey Smart Wallet
                    </div>
                    <div className="text-[11px] text-[#888888]">
                      Biometric 1-click WebAuthn (Soroban)
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                onClick={handleFreighterConnect}
                disabled={isConnecting}
                className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#111111] p-3 text-left transition-colors hover:bg-white/[0.05] disabled:opacity-50"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
                    <Wallet className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[#EDEDED]">
                      Freighter Wallet
                    </div>
                    <div className="text-[11px] text-[#888888]">
                      Browser extension signer
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>
            </div>
          )}

          <div className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] py-2 px-3 text-[11px] font-mono text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
            <span>OpenZeppelin Account & Freighter API</span>
          </div>
        </div>
      </div>
    </div>
  );
}
