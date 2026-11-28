"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { PasskeyModal } from "@/components/passkey-modal";
import { ArrowRight, Fingerprint, Sparkles, PlayCircle, Rocket, Wallet } from "lucide-react";
import { useWallet } from "@/context/WalletContext";

export default function EntryPage() {
  const { walletAddress } = useWallet();
  const [modalOpen, setModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");

  const openAuth = (mode: "signup" | "signin") => {
    setAuthMode(mode);
    setModalOpen(true);
  };

  const truncated = walletAddress
    ? `${walletAddress.substring(0, 4)}...${walletAddress.substring(walletAddress.length - 4)}`
    : null;

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#EDEDED] flex flex-col selection:bg-white/20 selection:text-white">
      <div className="absolute inset-0 grid-pattern pointer-events-none opacity-60" />
      <div className="absolute top-0 left-0 right-0 h-[480px] hero-radial-glow pointer-events-none" />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 border-b border-white/[0.08]">
        <div className="flex items-center gap-3 sm:gap-4">
          <BrandLogo size={18} />
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-neutral-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
            <span className="font-mono text-[11px] text-neutral-300">Testnet Live</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {truncated ? (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 sm:px-3.5 py-1.5 text-xs font-mono text-neutral-200 transition-colors hover:bg-white/[0.08]"
            >
              <span className="text-[#888888] hidden sm:inline">Connected:</span>
              <span>{truncated}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <button
              onClick={() => openAuth("signin")}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 sm:px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08]"
            >
              <Fingerprint className="h-3.5 w-3.5 text-neutral-400" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto flex flex-1 w-full max-w-6xl flex-col justify-center px-4 sm:px-6 py-16 sm:py-20 lg:py-28">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-neutral-400">
            <span className="font-mono text-[11px] text-neutral-300">Smart Wallets & Freighter</span>
            <span className="h-3 w-px bg-white/10" />
            <span>Passkey native or browser extension</span>
          </div>

          <h1 className="text-3xl font-medium tracking-tight text-[#EDEDED] sm:text-6xl sm:leading-[1.1]">
            Turn plain-English ideas into live Stellar apps.
          </h1>

          <p className="mt-4 sm:mt-6 max-w-2xl text-sm sm:text-lg text-[#888888]">
            Describe a payment or membership experience. Stellar Studio generates the app, explains every transaction before you sign, and deploys to Testnet.
          </p>

          <div className="mt-8 flex flex-col w-full sm:w-auto items-stretch sm:items-center gap-3 sm:flex-row">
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
              <Wallet className="h-4 w-4 text-neutral-400" />
              <span>Sign In with Wallet</span>
            </button>
          </div>

          <p className="mt-3 font-mono text-[11px] text-neutral-500">
            Passkey authentication · Automated smart contracts · Simulated pre-execution
          </p>
        </div>

        <div className="mt-20 lg:mt-24">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                1. Describe Your Idea
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Type your payment flow in natural language. Our specialized agent synthesizes UI components and compiles Soroban smart contract logic on the fly.
              </p>
            </div>

            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <PlayCircle className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                2. Preview & Simulate
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Test the interactive application with real-time transaction simulation. Understand exact balance changes and fees before committing a signature.
              </p>
            </div>

            <div className="spotlight-card rounded-xl p-6 transition-colors hover:bg-[#111111]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02]">
                <Rocket className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                3. Deploy to Stellar
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#888888]">
                Instantly deploy to Stellar Testnet with a shareable public URL and public explorer receipt. Zero server hosting or devops required.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl border-t border-white/[0.08] px-6 py-6 text-center">
        <div className="flex flex-col items-center justify-between gap-4 text-xs text-[#888888] sm:flex-row">
          <p>© 2026 Stellar Studio. Autonomous Soroban application builder.</p>
          <div className="flex items-center gap-6 font-mono text-[11px]">
            <span className="text-neutral-500">Stellar Testnet RPC</span>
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
