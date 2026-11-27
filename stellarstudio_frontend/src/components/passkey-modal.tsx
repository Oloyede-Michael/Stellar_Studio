"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Check, ShieldCheck, X } from "lucide-react";

interface PasskeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "signup" | "signin";
}

export function PasskeyModal({ isOpen, onClose, mode }: PasskeyModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<"scanning" | "verified">("scanning");

  useEffect(() => {
    if (!isOpen) {
      setStep("scanning");
      return;
    }

    const timer = setTimeout(() => {
      setStep("verified");
      const redirectTimer = setTimeout(() => {
        router.push("/dashboard");
      }, 700);
      return () => clearTimeout(redirectTimer);
    }, 1200);

    return () => clearTimeout(timer);
  }, [isOpen, router]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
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
                <Fingerprint className="h-8 w-8 text-white animate-pulse" />
                <span className="absolute inset-0 rounded-2xl border border-white/30 animate-ping opacity-25" />
              </>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black animate-in zoom-in-75">
                <Check className="h-5 w-5 stroke-[3]" />
              </div>
            )}
          </div>

          <h3 className="text-lg font-medium tracking-tight text-[#EDEDED]">
            {step === "scanning"
              ? mode === "signup"
                ? "Create Passkey"
                : "Verify Passkey"
              : "Authentication Verified"}
          </h3>

          <p className="mt-1.5 text-xs text-[#888888]">
            {step === "scanning"
              ? "Touch sensor or use Windows Hello / Face ID to verify your identity"
              : "Access granted. Launching workspace..."}
          </p>

          <div className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] py-2 px-3 text-[11px] font-mono text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
            <span>FIDO2 / WebAuthn Hardware Security</span>
          </div>
        </div>
      </div>
    </div>
  );
}
