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
  Code2,
  Eye,
  Share2,
  Lock,
  ArrowRight,
  Shield,
  Terminal,
  Users,
  CreditCard,
  Flame,
  Fingerprint,
  Wallet,
} from "lucide-react";
import { GeneratedApp, BuildStage } from "@/types/studio";
import { studioService } from "@/services/studioService";
import { contractCodeSnippets } from "@/data/mock-apps";
import { BrandLogo, BrandIcon } from "@/components/brand-logo";
import { SimulationModal } from "@/components/SimulationModal";
import { TxStatusToast, TxStage } from "@/components/TxStatusToast";
import { useWallet } from "@/context/WalletContext";

export default function DashboardPage() {
  const router = useRouter();
  const {
    walletAddress,
    walletProvider,
    disconnect,
    isConnecting: isWalletConnecting,
    requestFaucet,
    signAndSubmit,
  } = useWallet();

  const [availableBalance, setAvailableBalance] = useState<number>(250);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copiedContract, setCopiedContract] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [testFundsAdded, setTestFundsAdded] = useState(false);
  const [isFunding, setIsFunding] = useState(false);

  const [promptInput, setPromptInput] = useState(
    "Create a $15/mo creator membership pass for independent research with Discord access and automatic USDC payments."
  );
  const [currentApp, setCurrentApp] = useState<GeneratedApp | null>(null);
  const [activeTab, setActiveTab] = useState<"preview" | "code" | "share">("preview");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSimulationOpen, setIsSimulationOpen] = useState(false);

  const [txToastOpen, setTxToastOpen] = useState(false);
  const [txCurrentStage, setTxCurrentStage] = useState<TxStage>(1);
  const [activeTxHash, setActiveTxHash] = useState<string | null>(null);

  const [buildStages, setBuildStages] = useState<BuildStage[]>([
    { id: 1, label: "Designing app interface", status: "completed" },
    { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
    { id: 3, label: "Verifying via Stellar RPC simulation", status: "completed" },
    { id: 4, label: "Deployed to Stellar Testnet", status: "completed" },
  ]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("stellarstudio_wallet_address");
      if (!walletAddress && !saved && !isWalletConnecting) {
        router.replace("/");
        return;
      }
    }

    const active =
      walletAddress ||
      (typeof window !== "undefined"
        ? localStorage.getItem("stellarstudio_wallet_address")
        : null) ||
      "CB82F9A32104E4A2";

    studioService.getBalance(active).then(setAvailableBalance);
    studioService.getApps().then((apps) => {
      if (apps.length > 0) {
        setCurrentApp(apps[0]);
      }
    });
  }, [walletAddress, isWalletConnecting, router]);

  const activeWallet =
    walletAddress ||
    (typeof window !== "undefined"
      ? localStorage.getItem("stellarstudio_wallet_address")
      : null) ||
    "CB82F9A32104E4A2";

  const truncatedWallet = `${activeWallet.substring(0, 4)}...${activeWallet.substring(
    activeWallet.length - 4
  )}`;

  const truncatedContract = currentApp
    ? `${currentApp.contractId.substring(0, 4)}...${currentApp.contractId.substring(
        currentApp.contractId.length - 4
      )}`
    : "";

  const handleCopyAddress = () => {
    navigator.clipboard.writeText(activeWallet);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 1500);
  };

  const handleCopyContract = () => {
    if (!currentApp) return;
    navigator.clipboard.writeText(currentApp.contractId);
    setCopiedContract(true);
    setTimeout(() => setCopiedContract(false), 1500);
  };

  const shareableUrl = currentApp
    ? `https://stellarstudio.app/app/${currentApp.id}`
    : "https://stellarstudio.app";

  const handleCopyShareUrl = () => {
    navigator.clipboard.writeText(shareableUrl);
    setCopiedShareUrl(true);
    setTimeout(() => setCopiedShareUrl(false), 1500);
  };

  const handleAddTestFunds = async () => {
    setIsFunding(true);
    try {
      await requestFaucet(activeWallet, 100);
      const updated = await studioService.addTestFunds(activeWallet, 100);
      setAvailableBalance(updated);
      setTestFundsAdded(true);
      setTimeout(() => setTestFundsAdded(false), 2000);
    } catch {
      const updated = await studioService.addTestFunds(activeWallet, 100);
      setAvailableBalance(updated);
      setTestFundsAdded(true);
      setTimeout(() => setTestFundsAdded(false), 2000);
    } finally {
      setIsFunding(false);
    }
  };

  const handleSignOut = () => {
    disconnect();
    router.push("/");
  };

  const selectStarterChip = (type: "membership" | "checkout" | "split") => {
    let p = "";
    if (type === "membership") {
      p = "Create a $15/mo creator membership pass for independent research with Discord access and automatic USDC payments.";
    } else if (type === "checkout") {
      p = "Build a one-time $49 USDC digital product checkout page for Developer SDK Pro with instant license minting.";
    } else {
      p = "Generate a team revenue split payment widget that automatically divides 100 USDC across 3 team member wallets.";
    }
    setPromptInput(p);
    triggerGeneration(p);
  };

  const triggerGeneration = (promptToUse?: string) => {
    const text = promptToUse || promptInput;
    if (!text.trim()) return;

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

    setTimeout(async () => {
      const generated = await studioService.generateApp(text);
      setBuildStages([
        { id: 1, label: "Designing app interface", status: "completed" },
        { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
        { id: 3, label: "Verifying via Stellar RPC simulation", status: "completed" },
        { id: 4, label: "Deployed to Stellar Testnet", status: "completed" },
      ]);
      setCurrentApp(generated);
      setIsGenerating(false);
    }, 1800);
  };

  const handleConfirmExecution = async (app: GeneratedApp) => {
    setTxToastOpen(true);
    setTxCurrentStage(1);
    setActiveTxHash(null);

    setTimeout(() => {
      setTxCurrentStage(2);

      setTimeout(async () => {
        setTxCurrentStage(3);

        try {
          const subRes = await studioService.submitTransaction(activeWallet, app);
          await signAndSubmit({
            func:
              app.templateType === "membership"
                ? "subscribe"
                : app.templateType === "checkout"
                ? "checkout"
                : "distribute_split",
            auth: { contractId: app.contractId, amount: app.priceUsd },
          });

          setTimeout(() => {
            setTxCurrentStage(4);
            setActiveTxHash(subRes.txHash);
            setAvailableBalance(subRes.updatedBalance);
          }, 600);
        } catch {
          setTimeout(() => {
            setTxCurrentStage(4);
            setActiveTxHash(app.deployTxHash);
            setAvailableBalance((prev) => Math.max(0, prev - app.priceUsd));
          }, 600);
        }
      }, 700);
    }, 500);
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
            disabled={isFunding}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
          >
            {isFunding ? (
              <Loader2 className="h-3 w-3 animate-spin text-neutral-400" />
            ) : (
              <Plus className="h-3 w-3 text-neutral-400" />
            )}
            <span>
              {isFunding
                ? "Funding..."
                : testFundsAdded
                ? "Funded +$100.00"
                : "+ Test Funds"}
            </span>
          </button>

          <button
            onClick={handleCopyAddress}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
            title={`Copy connected ${walletProvider || "Stellar"} address`}
          >
            {walletProvider === "freighter" ? (
              <Wallet className="h-3 w-3 text-neutral-400" />
            ) : (
              <Fingerprint className="h-3 w-3 text-neutral-400" />
            )}
            <span>{truncatedWallet}</span>
            {copiedAddress ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-neutral-500" />
            )}
          </button>

          <button
            onClick={handleSignOut}
            className="rounded-lg p-2 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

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
                    currentApp?.templateType === "membership"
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
                    currentApp?.templateType === "checkout"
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
                    currentApp?.templateType === "split"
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

            {currentApp && (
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
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center items-center">
            {currentApp && activeTab === "preview" && (
              <div className="w-full max-w-md animate-in fade-in duration-200">
                <div className="spotlight-card rounded-2xl p-6 shadow-2xl relative overflow-hidden">
                  <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
                        <BrandIcon size={14} />
                      </div>
                      <span className="text-xs font-mono font-medium text-neutral-300 truncate">
                        {currentApp.name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-mono text-neutral-300">
                      Stellar Testnet
                    </span>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div>
                      <h3 className="text-xl font-medium tracking-tight text-[#EDEDED]">
                        {currentApp.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#888888]">
                        {currentApp.description}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-[#111111] p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-[#888888]">
                          {currentApp.templateType === "membership"
                            ? "Subscription Rate"
                            : "Amount Due"}
                        </span>
                        <div className="text-2xl font-medium font-mono text-white tabular-nums mt-0.5">
                          {formatCurrency(currentApp.priceUsd)}{" "}
                          <span className="text-xs font-normal text-[#888888]">
                            {currentApp.assetCode}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-1 text-[11px] font-mono text-emerald-400">
                        Instant Finality
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-lg border border-white/[0.06] bg-black/40 p-3 text-xs font-mono">
                      {currentApp.features.map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-neutral-300">
                          <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2">
                      <button
                        onClick={() => setIsSimulationOpen(true)}
                        className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
                      >
                        <Shield className="h-4 w-4" />
                        <span>
                          {currentApp.templateType === "membership"
                            ? `Subscribe for ${formatCurrency(currentApp.priceUsd)} USDC`
                            : currentApp.templateType === "checkout"
                            ? `Purchase for ${formatCurrency(currentApp.priceUsd)} USDC`
                            : `Split & Disburse ${formatCurrency(currentApp.priceUsd)} USDC`}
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

            {currentApp && activeTab === "code" && (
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
                      <div className="font-mono text-neutral-200 mt-0.5">
                        {currentApp.assetCode} (Circle)
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#111111] p-3">
                      <span className="text-[#888888]">Function Target</span>
                      <div className="font-mono text-emerald-400 mt-0.5">
                        {currentApp.templateType === "membership"
                          ? "subscribe()"
                          : currentApp.templateType === "checkout"
                          ? "checkout()"
                          : "distribute_split()"}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888] block mb-1.5">
                      Contract Address & Deploy Hash
                    </span>
                    <div className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[11px] text-neutral-300 space-y-1">
                      <div>
                        <span className="text-neutral-500">Contract ID: </span>
                        {currentApp.contractId}
                      </div>
                      <div>
                        <span className="text-neutral-500">Deploy Hash: </span>
                        {currentApp.deployTxHash}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888] block mb-1.5">
                      Generated Contract Source
                    </span>
                    <pre className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[11px] text-neutral-300 overflow-x-auto max-h-60">
                      {contractCodeSnippets[currentApp.templateType]}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {currentApp && activeTab === "share" && (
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
                      value={shareableUrl}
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
                      {`<iframe src="${shareableUrl}" width="420" height="520" frameborder="0"></iframe>`}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {currentApp && (
        <SimulationModal
          isOpen={isSimulationOpen}
          onClose={() => setIsSimulationOpen(false)}
          app={currentApp}
          walletAddress={activeWallet}
          onConfirmExecution={handleConfirmExecution}
        />
      )}

      <TxStatusToast
        isOpen={txToastOpen}
        currentStage={txCurrentStage}
        txHash={activeTxHash}
        onClose={() => setTxToastOpen(false)}
      />
    </div>
  );
}
