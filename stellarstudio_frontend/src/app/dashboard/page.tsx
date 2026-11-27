"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Plus,
  Copy,
  Check,
  LogOut,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Code2,
  Eye,
  Share2,
  Lock,
  ArrowRight,
  Shield,
  Layers,
  Terminal,
  Users,
  CreditCard,
  Flame,
} from "lucide-react";
import { GeneratedApp, BuildStage } from "@/types";
import { appPresets } from "@/data/mock-apps";
import { BrandLogo } from "@/components/brand-logo";
import { SimulationModal } from "@/components/SimulationModal";

export default function DashboardPage() {
  const router = useRouter();

  const [availableBalance, setAvailableBalance] = useState<number>(24500);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copiedContract, setCopiedContract] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [testFundsAdded, setTestFundsAdded] = useState(false);

  const [promptInput, setPromptInput] = useState(
    "Create a $15/mo creator membership pass for independent research with Discord access and automatic USDC payments."
  );
  const [currentAppKey, setCurrentAppKey] = useState<string>("membership");
  const [activeTab, setActiveTab] = useState<"preview" | "code" | "share">("preview");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSimulationOpen, setIsSimulationOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const [buildStages, setBuildStages] = useState<BuildStage[]>([
    { id: 1, label: "Designing app interface", status: "completed" },
    { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
    { id: 3, label: "Verifying via Stellar RPC simulation", status: "completed" },
    { id: 4, label: "Deployed to Stellar Testnet", status: "completed" },
  ]);

  const currentApp: GeneratedApp = appPresets[currentAppKey] || appPresets.membership;

  const walletAddress = "CB82F9A32104E4A2";
  const truncatedWallet = `${walletAddress.substring(0, 4)}...${walletAddress.substring(
    walletAddress.length - 4
  )}`;
  const truncatedContract = `${currentApp.contractId.substring(0, 4)}...${currentApp.contractId.substring(
    currentApp.contractId.length - 4
  )}`;

  const handleCopyAddress = () => {
    navigator.clipboard.writeText(walletAddress);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 1500);
  };

  const handleCopyContract = () => {
    navigator.clipboard.writeText(currentApp.contractId);
    setCopiedContract(true);
    setTimeout(() => setCopiedContract(false), 1500);
  };

  const handleCopyShareUrl = () => {
    navigator.clipboard.writeText(currentApp.shareableUrl);
    setCopiedShareUrl(true);
    setTimeout(() => setCopiedShareUrl(false), 1500);
  };

  const handleAddTestFunds = () => {
    setAvailableBalance((prev) => prev + 2500);
    setTestFundsAdded(true);
    setTimeout(() => setTestFundsAdded(false), 1500);
  };

  const selectStarterChip = (type: "membership" | "checkout" | "split") => {
    if (type === "membership") {
      setPromptInput(
        "Create a $15/mo creator membership pass for independent research with Discord access and automatic USDC payments."
      );
    } else if (type === "checkout") {
      setPromptInput(
        "Build a one-time $49 USDC digital product checkout page for Developer SDK Pro with instant license minting."
      );
    } else {
      setPromptInput(
        "Generate a team revenue split payment widget that automatically divides 100 USDC across 3 team member wallets."
      );
    }
    triggerGeneration(type);
  };

  const triggerGeneration = (targetType?: "membership" | "checkout" | "split") => {
    const determinedType =
      targetType ||
      (promptInput.toLowerCase().includes("split")
        ? "split"
        : promptInput.toLowerCase().includes("checkout") || promptInput.toLowerCase().includes("product")
        ? "checkout"
        : "membership");

    setIsGenerating(true);

    setBuildStages([
      { id: 1, label: "Designing app interface", status: "in_progress" },
      { id: 2, label: "Connecting Soroban smart contract", status: "waiting" },
      { id: 3, label: "Verifying via Stellar RPC simulation", status: "waiting" },
      { id: 4, label: "Deployed to Stellar Testnet", status: "waiting" },
    ]);

    setTimeout(() => {
      setBuildStages([
        { id: 1, label: "Designing app interface", status: "completed" },
        { id: 2, label: "Connecting Soroban smart contract", status: "in_progress" },
        { id: 3, label: "Verifying via Stellar RPC simulation", status: "waiting" },
        { id: 4, label: "Deployed to Stellar Testnet", status: "waiting" },
      ]);
    }, 600);

    setTimeout(() => {
      setBuildStages([
        { id: 1, label: "Designing app interface", status: "completed" },
        { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
        { id: 3, label: "Verifying via Stellar RPC simulation", status: "in_progress" },
        { id: 4, label: "Deployed to Stellar Testnet", status: "waiting" },
      ]);
    }, 1200);

    setTimeout(() => {
      setBuildStages([
        { id: 1, label: "Designing app interface", status: "completed" },
        { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
        { id: 3, label: "Verifying via Stellar RPC simulation", status: "completed" },
        { id: 4, label: "Deployed to Stellar Testnet", status: "completed" },
      ]);
      setCurrentAppKey(determinedType);
      setIsGenerating(false);
    }, 1800);
  };

  const handleTransactionSuccess = () => {
    setAvailableBalance((prev) => Math.max(0, prev - currentApp.amount));
    setSuccessToast(`Signed & executed on Stellar Testnet · -${currentApp.amount} USDC`);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(val);

  return (
    <div className="flex h-screen flex-col bg-[#000000] text-[#EDEDED] overflow-hidden selection:bg-white/20 selection:text-white">
      <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between border-b border-white/[0.08] bg-black/80 px-6 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <Link href="/">
            <BrandLogo size={18} />
          </Link>
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-neutral-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px] text-neutral-300">Stellar Testnet Node</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0A0A0A] px-3 py-1.5">
            <span className="text-[11px] text-[#888888]">Balance</span>
            <span className="font-mono text-xs font-medium text-[#EDEDED] tabular-nums">
              {formatCurrency(availableBalance)} USDC
            </span>
          </div>

          <button
            onClick={handleAddTestFunds}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08]"
          >
            <Plus className="h-3 w-3 text-neutral-400" />
            <span>{testFundsAdded ? "Added +$2,500" : "+ Test Funds"}</span>
          </button>

          <button
            onClick={handleCopyAddress}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
            title="Click to copy smart account address"
          >
            <span>{truncatedWallet}</span>
            {copiedAddress ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-neutral-500" />
            )}
          </button>

          <button
            onClick={() => router.push("/")}
            className="rounded-lg p-2 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {successToast && (
        <div className="absolute top-20 right-6 z-50 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-[#0A0A0A] px-4 py-2.5 text-xs text-emerald-400 shadow-xl animate-in slide-in-from-top-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{successToast}</span>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
        <aside className="w-full md:w-[400px] shrink-0 border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#0A0A0A] flex flex-col justify-between overflow-y-auto p-5">
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <Sparkles className="h-4 w-4 text-white" />
                <h2 className="text-sm font-medium tracking-tight text-[#EDEDED]">
                  AI Builder
                </h2>
              </div>
              <p className="text-xs text-[#888888] leading-relaxed">
                Describe your payment experience. The agent generates the frontend, configures Soroban contracts, and runs testnet simulation.
              </p>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <textarea
                  rows={4}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Describe a USDC payment page, subscription pass, or tip jar..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#111111] p-3 text-xs leading-relaxed text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20 resize-none"
                />
              </div>

              <button
                onClick={() => triggerGeneration()}
                disabled={isGenerating || !promptInput.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white py-2.5 text-xs font-medium text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Synthesizing Soroban App...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate App</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888]">
                Starter Chips
              </span>
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => selectStarterChip("membership")}
                  className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors flex items-center justify-between ${
                    currentAppKey === "membership"
                      ? "border-white/20 bg-white/[0.06] text-[#EDEDED]"
                      : "border-white/[0.06] bg-[#111111] text-neutral-400 hover:bg-[#161616] hover:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    <span>$15/mo Creator Membership</span>
                  </div>
                  <ArrowRight className="h-3 w-3 opacity-60" />
                </button>

                <button
                  onClick={() => selectStarterChip("checkout")}
                  className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors flex items-center justify-between ${
                    currentAppKey === "checkout"
                      ? "border-white/20 bg-white/[0.06] text-[#EDEDED]"
                      : "border-white/[0.06] bg-[#111111] text-neutral-400 hover:bg-[#161616] hover:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-3.5 w-3.5 text-blue-400" />
                    <span>Digital Product Checkout</span>
                  </div>
                  <ArrowRight className="h-3 w-3 opacity-60" />
                </button>

                <button
                  onClick={() => selectStarterChip("split")}
                  className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors flex items-center justify-between ${
                    currentAppKey === "split"
                      ? "border-white/20 bg-white/[0.06] text-[#EDEDED]"
                      : "border-white/[0.06] bg-[#111111] text-neutral-400 hover:bg-[#161616] hover:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Team Revenue Split</span>
                  </div>
                  <ArrowRight className="h-3 w-3 opacity-60" />
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888]">
                Agent Execution Feed
              </span>

              <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-[#111111] p-3.5">
                {buildStages.map((stage) => (
                  <div key={stage.id} className="flex items-center gap-2.5 text-xs">
                    {stage.status === "completed" && (
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </div>
                    )}
                    {stage.status === "in_progress" && (
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                      </div>
                    )}
                    {stage.status === "waiting" && (
                      <div className="h-2 w-2 rounded-full bg-neutral-700 ml-1 mr-1 shrink-0" />
                    )}

                    <span
                      className={`${
                        stage.status === "completed"
                          ? "text-[#EDEDED]"
                          : stage.status === "in_progress"
                          ? "text-white font-medium"
                          : "text-neutral-600"
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-[#888888]">
            <span>Model: Soroban Agent v2</span>
            <span>RPC: testnet.stellar.org</span>
          </div>
        </aside>

        <section className="flex-1 flex flex-col overflow-hidden bg-[#000000]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-3 bg-[#0A0A0A]/50 backdrop-blur-sm">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#111111] p-0.5 text-xs">
              <button
                onClick={() => setActiveTab("preview")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                  activeTab === "preview"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Live Preview</span>
              </button>

              <button
                onClick={() => setActiveTab("code")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                  activeTab === "code"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Contract & Code</span>
              </button>

              <button
                onClick={() => setActiveTab("share")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                  activeTab === "share"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Shareable App</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyContract}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
                title="Copy Soroban contract address"
              >
                <span className="text-[#888888]">Contract:</span>
                <span>{truncatedContract}</span>
                {copiedContract ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3 text-neutral-500" />
                )}
              </button>

              <a
                href={`https://stellar.expert/explorer/testnet/contract/${currentApp.contractId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-xs text-neutral-400 hover:text-white transition-colors"
                title="View on Stellar Expert Explorer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center items-center">
            {activeTab === "preview" && (
              <div className="w-full max-w-md animate-in fade-in duration-200">
                <div className="spotlight-card rounded-2xl p-6 shadow-2xl relative overflow-hidden">
                  <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
                        <BrandLogo size={14} className="gap-0" />
                      </div>
                      <span className="text-xs font-mono text-neutral-400">
                        {currentApp.contractName}
                      </span>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-neutral-300">
                      Stellar Testnet
                    </span>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div>
                      <h3 className="text-xl font-medium tracking-tight text-[#EDEDED]">
                        {currentApp.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#888888]">
                        {currentApp.tagline}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-[#111111] p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-[#888888]">
                          {currentApp.billingType === "monthly" ? "Subscription Rate" : "Amount Due"}
                        </span>
                        <div className="text-2xl font-medium font-mono text-white tabular-nums mt-0.5">
                          {formatCurrency(currentApp.amount)}{" "}
                          <span className="text-xs font-normal text-[#888888]">USDC</span>
                        </div>
                      </div>
                      <span className="rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-1 text-[11px] font-mono text-emerald-400">
                        Instant Finality
                      </span>
                    </div>

                    <p className="text-xs text-neutral-300 leading-relaxed">
                      {currentApp.description}
                    </p>

                    {currentApp.type === "split" && (
                      <div className="space-y-1.5 rounded-lg border border-white/[0.06] bg-black/40 p-3 text-xs font-mono">
                        <div className="flex justify-between text-neutral-400">
                          <span>Core Engineering (50%)</span>
                          <span>$50.00 USDC</span>
                        </div>
                        <div className="flex justify-between text-neutral-400">
                          <span>Design System (30%)</span>
                          <span>$30.00 USDC</span>
                        </div>
                        <div className="flex justify-between text-neutral-400">
                          <span>Community Treasury (20%)</span>
                          <span>$20.00 USDC</span>
                        </div>
                      </div>
                    )}

                    <div className="pt-2">
                      <button
                        onClick={() => setIsSimulationOpen(true)}
                        className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
                      >
                        <Shield className="h-4 w-4" />
                        <span>
                          {currentApp.type === "membership"
                            ? `Subscribe for ${formatCurrency(currentApp.amount)} USDC`
                            : currentApp.type === "checkout"
                            ? `Purchase for ${formatCurrency(currentApp.amount)} USDC`
                            : `Split & Disburse ${formatCurrency(currentApp.amount)} USDC`}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#888888] font-mono pt-1">
                      <Lock className="h-3 w-3" />
                      <span>Pre-Transaction Simulation Required Before Signing</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "code" && (
              <div className="w-full max-w-2xl space-y-4 animate-in fade-in duration-200">
                <div className="spotlight-card rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-neutral-400" />
                      <span className="text-xs font-mono text-[#EDEDED]">
                        Soroban Smart Contract Specification
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500">
                      Rust SDK 21.0
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-white/[0.06] bg-[#111111] p-3">
                      <span className="text-[#888888]">Connected Asset</span>
                      <div className="font-mono text-neutral-200 mt-0.5">{currentApp.asset}</div>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#111111] p-3">
                      <span className="text-[#888888]">Function Target</span>
                      <div className="font-mono text-emerald-400 mt-0.5">{currentApp.functionName}()</div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888] block mb-1.5">
                      Simulated Payload Arguments
                    </span>
                    <pre className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[11px] text-neutral-300 overflow-x-auto">
                      {currentApp.functionArgs}
                    </pre>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888] block mb-1.5">
                      Generated Contract Source
                    </span>
                    <pre className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[11px] text-neutral-300 overflow-x-auto max-h-60">
                      {currentApp.contractCodeSnippet}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "share" && (
              <div className="w-full max-w-lg space-y-5 animate-in fade-in duration-200">
                <div className="spotlight-card rounded-xl p-6 space-y-5 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02]">
                    <Share2 className="h-6 w-6 text-white" />
                  </div>

                  <div>
                    <h3 className="text-base font-medium tracking-tight text-[#EDEDED]">
                      Shareable Live App
                    </h3>
                    <p className="mt-1 text-xs text-[#888888]">
                      Anyone with this link can interact with your Soroban application directly on Stellar Testnet.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111111] p-2">
                    <input
                      type="text"
                      readOnly
                      value={currentApp.shareableUrl}
                      className="flex-1 bg-transparent px-2 text-xs font-mono text-neutral-300 focus:outline-none"
                    />
                    <button
                      onClick={handleCopyShareUrl}
                      className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-neutral-200 transition-colors"
                    >
                      {copiedShareUrl ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-left rounded-lg border border-white/[0.06] bg-black/40 p-3 space-y-1 text-xs">
                    <span className="text-[#888888] text-[11px] font-mono">Embed Widget (IFrame):</span>
                    <pre className="font-mono text-[11px] text-neutral-400 overflow-x-auto p-1">
                      {`<iframe src="${currentApp.shareableUrl}" width="420" height="520" frameborder="0"></iframe>`}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <SimulationModal
        isOpen={isSimulationOpen}
        onClose={() => setIsSimulationOpen(false)}
        app={currentApp}
        onSuccess={handleTransactionSuccess}
      />
    </div>
  );
}
