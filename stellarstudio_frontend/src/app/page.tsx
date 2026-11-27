"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { PasskeyModal } from "@/components/passkey-modal";
import { ArrowRight, Fingerprint, Lock, ShieldCheck, Zap } from "lucide-react";

export default function EntryPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");

  const openAuth = (mode: "signup" | "signin") => {
    setAuthMode(mode);
    setModalOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#EDEDED] flex flex-col selection:bg-white/20 selection:text-white">
      <div className="absolute inset-0 grid-pattern pointer-events-none opacity-60" />
      <div className="absolute top-0 left-0 right-0 h-[480px] hero-radial-glow pointer-events-none" />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6 border-b border-white/[0.08]">
        <div className="flex items-center gap-4">
          <BrandLogo size={18} />
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-neutral-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
            <span className="font-mono text-[11px] text-neutral-300">Testnet Live</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => openAuth("signin")}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08]"
          >
            <Fingerprint className="h-3.5 w-3.5 text-neutral-400" />
            <span>Sign In</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex flex-1 w-full max-w-6xl flex-col justify-center px-6 py-20 lg:py-28">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-neutral-400">
            <span className="font-mono text-[11px] text-neutral-300">Passkey Native</span>
            <span className="h-3 w-px bg-white/10" />
            <span>Hardware biometric escrow authentication</span>
          </div>

          <h1 className="text-4xl font-medium tracking-tight text-[#EDEDED] sm:text-6xl sm:leading-[1.1]">
            Programmable Escrow for Modern Commerce
          </h1>

          <p className="mt-6 max-w-xl text-base text-[#888888] sm:text-lg">
            Lock funds securely in automated vaults and release payments instantly when agreed project milestones are verified.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <button
              onClick={() => openAuth("signup")}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
            >
              <Fingerprint className="h-4 w-4" />
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-70" />
            </button>

            <button
              onClick={() => openAuth("signin")}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.08]"
            >
              <span>Sign In with Passkey</span>
            </button>
          </div>

          <p className="mt-3 font-mono text-[11px] text-neutral-500">
            No seed phrases or passwords required · Hardware security secured
          </p>
        </div>

        <div className="mt-20 lg:mt-24">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <Lock className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                1. Fund Vault
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Deposit digital dollars into an autonomous single-purpose vault. Capital remains cryptographically guarded with zero custodial counterparty risk.
              </p>
            </div>

            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                2. Verify Milestone
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Counterparties submit objective deliverables. Multi-party passkey signatures or automated verification proofs validate completion.
              </p>
            </div>

            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <Zap className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                3. Instant Payout
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Once verified, settlement executes in sub-second finality directly to recipient accounts with definitive digital receipts.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl border-t border-white/[0.08] px-6 py-6 text-center">
        <div className="flex flex-col items-center justify-between gap-4 text-xs text-[#888888] sm:flex-row">
          <p>© 2026 Stellar Studio. Enterprise settlement infrastructure.</p>
          <div className="flex items-center gap-6 font-mono text-[11px]">
            <span className="text-neutral-500">Network: Public Testnet</span>
            <Link href="/dashboard" className="text-neutral-400 hover:text-white transition-colors">
              Direct Workspace Access →
            </Link>
          </div>
        </div>
      </footer>

      <PasskeyModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={authMode}
      />
    </div>
  );
}
