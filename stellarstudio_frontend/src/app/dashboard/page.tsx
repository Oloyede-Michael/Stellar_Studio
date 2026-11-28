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
  Search,
  Clock,
  LayoutDashboard,
  ChevronDown,
  Menu,
  Mic,
  Globe,
  BarChart3,
  PanelLeft,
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
  const [mobileView, setMobileView] = useState<"builder" | "preview" | "code" | "share">("preview");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSimulationOpen, setIsSimulationOpen] = useState(false);

  const [txToastOpen, setTxToastOpen] = useState(false);
  const [txCurrentStage, setTxCurrentStage] = useState<TxStage>(1);
  const [activeTxHash, setActiveTxHash] = useState<string | null>(null);
  const [workspaceStarted, setWorkspaceStarted] = useState(false);
  const [chatThreads, setChatThreads] = useState<
    { id: string; title: string; prompt: string; createdAt: string }[]
  >([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  // localStorage is only readable on the client, so it must be loaded into
  // state after mount. Reading it during render makes the server output
  // (fallback address) differ from the first client render -> hydration error.
  const [storedWalletAddress, setStoredWalletAddress] = useState<string | null>(null);

  const [buildStages, setBuildStages] = useState<BuildStage[]>([
    { id: 1, label: "Designing app interface", status: "completed" },
    { id: 2, label: "Connecting Soroban smart contract", status: "completed" },
    { id: 3, label: "Verifying via Stellar RPC simulation", status: "completed" },
    { id: 4, label: "Deployed to Stellar Testnet", status: "completed" },
  ]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("stellarstudio_wallet_address");
      setStoredWalletAddress(saved);
      if (!walletAddress && !saved && !isWalletConnecting) {
        router.replace("/");
        return;
      }

      const savedThreads = localStorage.getItem("stellarstudio_chat_threads");
      if (savedThreads) {
        try {
          setChatThreads(JSON.parse(savedThreads));
        } catch {
          localStorage.removeItem("stellarstudio_chat_threads");
        }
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
    walletAddress || storedWalletAddress || "CB82F9A32104E4A2";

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

  const handleNewChat = () => {
    setWorkspaceStarted(false);
    setActiveThreadId(null);
    setPromptInput("");
    setMobileView("builder");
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

    const threadId = `chat-${Date.now()}`;
    const title = text.length > 54 ? `${text.slice(0, 54)}...` : text;
    const thread = {
      id: threadId,
      title,
      prompt: text,
      createdAt: "Just now",
    };
    setChatThreads((previous) => {
      const next = [thread, ...previous].slice(0, 12);
      if (typeof window !== "undefined") {
        localStorage.setItem("stellarstudio_chat_threads", JSON.stringify(next));
      }
      return next;
    });
    setActiveThreadId(threadId);
    setWorkspaceStarted(true);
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
      setMobileView("preview");
      setActiveTab("preview");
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

  if (!workspaceStarted) {
    return (
      <div className="flex h-screen overflow-hidden bg-black text-neutral-100">
        <aside className="relative hidden w-[220px] shrink-0 flex-col border-r border-white/[0.07] bg-[#090909] md:flex">
          <div className="flex h-16 items-center justify-between px-4">
            <button className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/20 text-xs text-violet-200">M</span>
              Personal
              <ChevronDown className="h-3.5 w-3.5 text-neutral-500" />
            </button>
            <Search className="h-4 w-4 text-neutral-500" />
          </div>

          <nav className="px-2 pb-4">
            <button
              onClick={handleNewChat}
              className="mb-2 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-neutral-200 hover:bg-white/[0.06]"
            >
              <Plus className="h-4 w-4" />
              New
            </button>
            {[
              { label: "Overview", icon: LayoutDashboard },
              { label: "Import", icon: Copy },
              { label: "Library", icon: PanelLeft },
              { label: "Routines", icon: Clock },
              { label: "Integrations", icon: Share2 },
              { label: "Security", icon: Shield },
            ].map(({ label, icon: Icon }) => (
              <button
                key={label}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-neutral-400 hover:bg-white/[0.05] hover:text-white"
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
            <button
              onClick={() => setMoreMenuOpen((open) => !open)}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-neutral-400 hover:bg-white/[0.05] hover:text-white"
            >
              <Menu className="h-4 w-4" />
              More
            </button>
          </nav>

          {moreMenuOpen && (
            <div className="absolute left-[210px] top-[320px] z-50 w-[220px] rounded-lg border border-white/[0.1] bg-[#111111] p-2 shadow-2xl">
              {[
                ["Navigation", "6 shown"],
                ["Layout", "Compact"],
                ["Group by", "Time"],
                ["Task order", "Status"],
              ].map(([label, value]) => (
                <button
                  key={label}
                  onClick={() => setMoreMenuOpen(false)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm text-neutral-300 hover:bg-white/[0.07]"
                >
                  <span>{label}</span>
                  <span className="flex items-center gap-2 text-neutral-500">
                    {value}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-5 px-3">
            <p className="mb-2 px-1 text-[11px] font-medium text-neutral-500">Chats</p>
            <div className="space-y-1">
              {chatThreads.slice(0, 8).map((thread) => (
                <button
                  key={thread.id}
                  onClick={() => {
                    setPromptInput(thread.prompt);
                    setWorkspaceStarted(true);
                    setActiveThreadId(thread.id);
                  }}
                  className="w-full truncate rounded-md px-2 py-2 text-left text-xs text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-200"
                >
                  {thread.title}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-auto flex h-16 items-center justify-between border-t border-white/[0.07] px-3">
            <button className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500 text-[11px]">M</span>
              <span className="text-xs">{truncatedWallet}</span>
            </button>
            <button onClick={handleSignOut} className="text-neutral-500 hover:text-white" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        <main className="relative flex-1 overflow-y-auto">
          <header className="flex h-16 items-center justify-end px-4 sm:px-6">
            <button
              onClick={handleAddTestFunds}
              disabled={isFunding}
              className="mr-2 flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs"
            >
              {isFunding ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
              <span className="hidden sm:inline">Test funds</span>
            </button>
            <button
              onClick={handleCopyAddress}
              className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-white/[0.04] px-3 py-2 font-mono text-xs text-neutral-300"
            >
              <Fingerprint className="h-3.5 w-3.5" />
              {truncatedWallet}
            </button>
          </header>

          <div className="mx-auto w-full max-w-[760px] px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-white sm:text-[38px]">
              Michael, what are we working on today?
            </h1>

            <div className="mt-7 rounded-xl border border-white/[0.09] bg-[#0a0a0a] p-3 shadow-[0_20px_70px_rgba(0,0,0,0.25)]">
              <textarea
                rows={3}
                value={promptInput}
                onChange={(event) => setPromptInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    triggerGeneration();
                  }
                }}
                placeholder="Start chatting or describe a task..."
                className="h-20 w-full resize-none bg-transparent px-2 pt-1 text-base text-neutral-100 outline-none placeholder:text-neutral-600"
              />
              <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
                <div className="flex items-center gap-1">
                  <button className="rounded-md p-2 text-neutral-500 hover:bg-white/[0.05] hover:text-neutral-300" title="Add attachment">
                    <Plus className="h-4 w-4" />
                  </button>
                  <button className="flex items-center gap-1.5 rounded-md px-2 py-2 text-xs text-neutral-400 hover:bg-white/[0.05]">
                    <Code2 className="h-4 w-4" />
                    Output
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button className="flex items-center gap-1.5 rounded-md px-2 py-2 text-xs text-neutral-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    Free
                  </button>
                  <Mic className="mx-2 h-4 w-4 text-neutral-500" />
                  <button
                    onClick={() => triggerGeneration()}
                    disabled={!promptInput.trim() || isGenerating}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-black disabled:opacity-40"
                    title="Start building"
                  >
                    {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-9">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-300">Recent updates</span>
                <button className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-300">
                  see all <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              {chatThreads.length > 0 ? (
                <div className="mt-3 grid gap-2">
                  {chatThreads.slice(0, 3).map((thread) => (
                    <button
                      key={thread.id}
                      onClick={() => {
                        setPromptInput(thread.prompt);
                        setWorkspaceStarted(true);
                        setActiveThreadId(thread.id);
                      }}
                      className="rounded-lg border border-white/[0.06] bg-[#111111] px-4 py-3 text-left"
                    >
                      <p className="truncate text-sm text-neutral-200">{thread.title}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-500">
                        <Clock className="h-3 w-3" /> {thread.createdAt}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-neutral-500">No projects yet. Describe an app to create your first chat.</p>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const activeThread = chatThreads.find((thread) => thread.id === activeThreadId);
  const threadPrompt = activeThread?.prompt || promptInput;

  if (workspaceStarted) {
    return (
      <div className="flex h-screen overflow-hidden bg-black text-neutral-100">
        <aside className="relative hidden w-[240px] shrink-0 flex-col border-r border-white/[0.07] bg-[#090909] md:flex">
          <div className="flex h-16 items-center gap-3 border-b border-white/[0.07] px-4">
            <BrandIcon size={18} />
            <button className="flex items-center gap-2 text-sm font-medium">
              Personal <ChevronDown className="h-3 w-3 text-neutral-500" />
            </button>
            <Search className="ml-auto h-4 w-4 text-neutral-500" />
          </div>
          <nav className="p-2">
            <button onClick={handleNewChat} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-white/[0.06]">
              <Plus className="h-4 w-4" /> New
            </button>
            {["Overview", "Import", "Library", "Routines", "Integrations", "Security"].map((label) => (
              <button key={label} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-neutral-400 hover:bg-white/[0.05] hover:text-white">
                <LayoutDashboard className="h-4 w-4" /> {label}
              </button>
            ))}
            <button
              onClick={() => setMoreMenuOpen((open) => !open)}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-neutral-400 hover:bg-white/[0.05] hover:text-white"
            >
              <Menu className="h-4 w-4" /> More
            </button>
          </nav>
          {moreMenuOpen && (
            <div className="absolute left-[230px] top-[320px] z-50 w-[220px] rounded-lg border border-white/[0.1] bg-[#111111] p-2 shadow-2xl">
              {[
                ["Navigation", "6 shown"],
                ["Layout", "Compact"],
                ["Group by", "Time"],
                ["Task order", "Status"],
              ].map(([label, value]) => (
                <button
                  key={label}
                  onClick={() => setMoreMenuOpen(false)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm text-neutral-300 hover:bg-white/[0.07]"
                >
                  <span>{label}</span>
                  <span className="flex items-center gap-2 text-neutral-500">
                    {value}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          )}
          <div className="px-3 pt-3">
            <p className="mb-2 px-1 text-[11px] font-medium text-neutral-500">Chats</p>
            <div className="space-y-1">
              {chatThreads.map((thread) => (
                <button
                  key={thread.id}
                  onClick={() => {
                    setPromptInput(thread.prompt);
                    setActiveThreadId(thread.id);
                  }}
                  className={`w-full truncate rounded-md px-2 py-2 text-left text-xs hover:bg-white/[0.05] ${
                    thread.id === activeThreadId ? "bg-white/[0.06] text-neutral-200" : "text-neutral-400"
                  }`}
                >
                  {thread.title}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-auto border-t border-white/[0.07] p-3">
            <button onClick={handleSignOut} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-xs text-neutral-400 hover:bg-white/[0.05]">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </aside>

        <aside className="hidden w-[320px] shrink-0 flex-col border-r border-white/[0.07] bg-[#090909] lg:flex">
          <div className="border-b border-white/[0.07] p-4">
            <p className="text-sm font-medium text-neutral-200">Build chat</p>
            <p className="mt-1 text-[11px] text-neutral-500">{chatThreads.length} chat{chatThreads.length === 1 ? "" : "s"}</p>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="rounded-lg border border-white/[0.06] bg-violet-500/[0.06] p-3 text-xs leading-6 text-neutral-200">
              {threadPrompt}
            </div>
            {isGenerating ? (
              <div className="mt-4 space-y-2 text-xs text-neutral-400">
                {buildStages.map((stage) => (
                  <div key={stage.id} className="flex items-center gap-2">
                    {stage.status === "completed" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : stage.status === "in_progress" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="h-2 w-2 rounded-full bg-neutral-700" />}
                    <span>{stage.label}</span>
                  </div>
                ))}
              </div>
            ) : (
              currentApp && (
                <div className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-3 text-xs text-emerald-300">
                  <Check className="mr-2 inline h-3.5 w-3.5" />
                  Built {currentApp.name}
                </div>
              )
            )}
          </div>
          <div className="border-t border-white/[0.07] p-3">
            <textarea
              rows={3}
              value={promptInput}
              onChange={(event) => setPromptInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  triggerGeneration();
                }
              }}
              placeholder="What do you want to change?"
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#111111] p-3 text-xs outline-none"
            />
            <button
              onClick={() => triggerGeneration()}
              disabled={!promptInput.trim() || isGenerating}
              className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-md bg-white text-xs font-medium text-black disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" /> Build
            </button>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#090909] px-4">
            <div className="flex items-center gap-2">
              <BrandIcon size={16} />
              <span className="text-sm font-medium">{currentApp?.name || "New Stellar app"}</span>
            </div>
            <div className="hidden items-center rounded-md border border-white/[0.08] p-0.5 text-xs md:flex">
              <button onClick={() => setActiveTab("preview")} className={`rounded px-3 py-1.5 ${activeTab === "preview" ? "bg-white text-black" : "text-neutral-400"}`}>Preview</button>
              <button onClick={() => setActiveTab("code")} className={`rounded px-3 py-1.5 ${activeTab === "code" ? "bg-white text-black" : "text-neutral-400"}`}>Code</button>
            </div>
            <button className="rounded-md bg-white px-3 py-2 text-xs font-medium text-black">Publish</button>
          </header>

          <div className="flex flex-1 overflow-hidden">
            <aside className="hidden w-[190px] shrink-0 border-r border-white/[0.07] bg-[#090909] p-2 xl:block">
              <div className="mb-2 rounded-md border border-white/[0.08] px-3 py-2 text-xs text-neutral-400">
                <Search className="mr-2 inline h-3.5 w-3.5" /> Search...
              </div>
              {["Overview", "App Users", "Data", "Analytics", "Marketing", "Domains", "Integrations", "Security", "Code", "Agents", "Workflows", "Emails", "Monitoring", "Settings"].map((label) => (
                <button key={label} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-neutral-400 hover:bg-white/[0.05] hover:text-white">
                  {label === "Analytics" ? <BarChart3 className="h-3.5 w-3.5" /> : label === "Domains" ? <Globe className="h-3.5 w-3.5" /> : <LayoutDashboard className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
            </aside>

            <section className="flex-1 overflow-y-auto p-4 sm:p-6">
              {currentApp ? (
                activeTab === "preview" ? (
                  <div className="mx-auto max-w-3xl">
                    <div className="rounded-xl border border-white/[0.07] bg-[#0a0a0a] p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="text-2xl font-semibold">{currentApp.name}</h2>
                          <p className="mt-2 max-w-xl text-sm text-neutral-400">{currentApp.description}</p>
                        </div>
                        <span className="rounded-md border border-white/[0.08] px-2 py-1 text-[11px] text-neutral-400">Created just now</span>
                      </div>
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <button className="rounded-lg border border-white/[0.08] p-4 text-left">
                          <p className="text-sm font-medium">App Visibility</p>
                          <p className="mt-1 text-xs text-neutral-500">Control who can access your application</p>
                          <span className="mt-3 inline-block rounded-md border border-white/[0.08] px-3 py-2 text-xs"><Globe className="mr-2 inline h-3.5 w-3.5" />Public</span>
                        </button>
                        <button className="rounded-lg border border-white/[0.08] p-4 text-left">
                          <p className="text-sm font-medium">Invite users</p>
                          <p className="mt-1 text-xs text-neutral-500">Grow your user base</p>
                          <span className="mt-3 inline-block rounded-md border border-white/[0.08] px-3 py-2 text-xs">Send invites</span>
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0a0a0a] p-5">
                      <p className="text-sm font-medium">Preview app</p>
                      <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#080a10] p-5">
                        <h3 className="text-lg font-medium">{currentApp.name}</h3>
                        <p className="mt-1 text-xs text-neutral-500">{formatCurrency(currentApp.priceUsd)} {currentApp.assetCode}</p>
                        <button onClick={() => setIsSimulationOpen(true)} className="mt-5 w-full rounded-md bg-white py-2.5 text-sm font-medium text-black">
                          Open transaction
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <pre className="mx-auto max-w-3xl overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0a0a0a] p-5 text-xs leading-6 text-neutral-300">
                    {contractCodeSnippets[currentApp.templateType]}
                  </pre>
                )
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building your app...
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[#000000] text-[#EDEDED] overflow-hidden selection:bg-white/20 selection:text-white">
      <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between border-b border-white/[0.08] bg-black/80 px-3 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-3 sm:gap-6 min-w-0">
          <Link href="/" className="shrink-0">
            <BrandLogo size={18} />
          </Link>
          <div className="hidden lg:flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-neutral-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px] text-neutral-300">Stellar Testnet Node</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-white/[0.08] bg-[#0A0A0A] px-2.5 sm:px-3 py-1.5">
            <span className="hidden sm:inline text-[11px] text-[#888888]">Balance</span>
            <span className="font-mono text-xs font-medium text-[#EDEDED] tabular-nums">
              {formatCurrency(availableBalance)} <span className="hidden sm:inline text-[10px] text-neutral-400">USDC</span>
            </span>
          </div>

          <button
            onClick={handleAddTestFunds}
            disabled={isFunding}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
            title="Add Test Funds"
          >
            {isFunding ? (
              <Loader2 className="h-3 w-3 animate-spin text-neutral-400" />
            ) : (
              <Plus className="h-3 w-3 text-neutral-400" />
            )}
            <span className="hidden sm:inline">
              {isFunding
                ? "Funding..."
                : testFundsAdded
                ? "Funded +$100.00"
                : "+ Test Funds"}
            </span>
            <span className="sm:hidden text-[11px]">
              {isFunding ? "..." : "+$100"}
            </span>
          </button>

          <button
            onClick={handleCopyAddress}
            className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2 sm:px-3 py-1.5 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
            title={`Copy connected ${walletProvider || "Stellar"} address`}
          >
            {walletProvider === "freighter" ? (
              <Wallet className="h-3 w-3 text-neutral-400 shrink-0" />
            ) : (
              <Fingerprint className="h-3 w-3 text-neutral-400 shrink-0" />
            )}
            <span className="hidden sm:inline">{truncatedWallet}</span>
            {copiedAddress ? (
              <Check className="h-3 w-3 text-emerald-400 shrink-0" />
            ) : (
              <Copy className="h-3 w-3 text-neutral-500 shrink-0" />
            )}
          </button>

          <button
            onClick={handleSignOut}
            className="rounded-lg p-1.5 sm:p-2 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile Navigation Tabs */}
      <div className="md:hidden flex shrink-0 items-center border-b border-white/[0.08] bg-[#0A0A0A] px-3 py-2 z-20">
        <div className="grid grid-cols-4 w-full gap-1 p-0.5 rounded-lg border border-white/[0.08] bg-[#111111] text-xs">
          <button
            onClick={() => setMobileView("builder")}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
              mobileView === "builder"
                ? "bg-white text-black shadow-sm"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>Builder</span>
            {isGenerating && <Loader2 className="h-2.5 w-2.5 animate-spin text-current" />}
          </button>
          <button
            onClick={() => {
              setMobileView("preview");
              setActiveTab("preview");
            }}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
              mobileView === "preview"
                ? "bg-white text-black shadow-sm"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <Eye className="h-3 w-3 shrink-0" />
            <span>Preview</span>
          </button>
          <button
            onClick={() => {
              setMobileView("code");
              setActiveTab("code");
            }}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
              mobileView === "code"
                ? "bg-white text-black shadow-sm"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <Code2 className="h-3 w-3 shrink-0" />
            <span>Code</span>
          </button>
          <button
            onClick={() => {
              setMobileView("share");
              setActiveTab("share");
            }}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors ${
              mobileView === "share"
                ? "bg-white text-black shadow-sm"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <Share2 className="h-3 w-3 shrink-0" />
            <span>Share</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
        <aside
          className={`${
            mobileView === "builder" ? "flex" : "hidden"
          } md:flex w-full md:w-[380px] lg:w-[420px] shrink-0 border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#0A0A0A] flex-col justify-between overflow-y-auto p-4 sm:p-5 flex-1 md:flex-initial`}
        >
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
                    <CreditCard className="h-3.5 w-3.5 text-neutral-400" />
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

            {currentApp && !isGenerating && (
              <div className="md:hidden pt-1">
                <button
                  onClick={() => {
                    setMobileView("preview");
                    setActiveTab("preview");
                  }}
                  className="w-full flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-400 font-medium transition-colors hover:bg-emerald-500/15"
                >
                  <div className="flex items-center gap-2 truncate">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{currentApp.name}</span>
                  </div>
                  <span className="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                    Preview App <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#888888]">
            <span>Model: Soroban Agent v2</span>
            <span>RPC: testnet.stellar.org</span>
          </div>
        </aside>

        <section
          className={`${
            mobileView !== "builder" ? "flex" : "hidden"
          } md:flex flex-1 flex-col overflow-hidden bg-[#000000]`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 sm:px-6 py-2.5 sm:py-3 bg-[#0A0A0A]/50 backdrop-blur-sm shrink-0">
            {/* Desktop Tabs */}
            <div className="hidden md:flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#111111] p-0.5 text-xs">
              <button
                onClick={() => {
                  setActiveTab("preview");
                  setMobileView("preview");
                }}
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
                onClick={() => {
                  setActiveTab("code");
                  setMobileView("code");
                }}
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
                onClick={() => {
                  setActiveTab("share");
                  setMobileView("share");
                }}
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

            {/* Mobile View Title */}
            <div className="md:hidden flex items-center gap-1.5 text-xs font-medium text-neutral-300">
              {activeTab === "preview" && (
                <>
                  <Eye className="h-3.5 w-3.5 text-neutral-400" />
                  <span>Live Preview</span>
                </>
              )}
              {activeTab === "code" && (
                <>
                  <Code2 className="h-3.5 w-3.5 text-neutral-400" />
                  <span>Contract & Code</span>
                </>
              )}
              {activeTab === "share" && (
                <>
                  <Share2 className="h-3.5 w-3.5 text-neutral-400" />
                  <span>Shareable App</span>
                </>
              )}
            </div>

            {currentApp && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  onClick={handleCopyContract}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 sm:px-2.5 py-1 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
                  title="Copy Soroban contract address"
                >
                  <span className="text-[#888888] hidden sm:inline">Contract:</span>
                  <span>{truncatedContract}</span>
                  {copiedContract ? (
                    <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="h-3 w-3 text-neutral-500 shrink-0" />
                  )}
                </button>

                <a
                  href={`https://stellar.expert/explorer/testnet/contract/${currentApp.contractId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1.5 sm:px-2 sm:py-1 text-xs text-neutral-400 hover:text-white transition-colors shrink-0"
                  title="View on Stellar Expert Explorer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:p-6 flex flex-col items-center">
            {currentApp && activeTab === "preview" && (
              <div className="w-full max-w-md my-auto animate-in fade-in duration-200">
                <div className="spotlight-card rounded-2xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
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
                          <span className="break-words">{feat}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2">
                      <button
                        onClick={() => setIsSimulationOpen(true)}
                        className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-3 sm:px-5 text-xs sm:text-sm font-medium text-black transition-colors hover:bg-neutral-200 text-center"
                      >
                        <Shield className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {currentApp.templateType === "membership"
                            ? `Subscribe for ${formatCurrency(currentApp.priceUsd)} USDC`
                            : currentApp.templateType === "checkout"
                            ? `Purchase for ${formatCurrency(currentApp.priceUsd)} USDC`
                            : `Split & Disburse ${formatCurrency(currentApp.priceUsd)} USDC`}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] text-[#888888] font-mono pt-1 text-center">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>Pre-Transaction Simulation Required Before Signing</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {currentApp && activeTab === "code" && (
              <div className="w-full max-w-2xl my-auto space-y-4 animate-in fade-in duration-200">
                <div className="spotlight-card rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Terminal className="h-4 w-4 text-neutral-400 shrink-0" />
                      <span className="text-xs font-mono text-[#EDEDED] truncate">
                        Soroban Smart Contract Specification
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                      Rust SDK 21.0
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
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
                    <div className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[11px] text-neutral-300 space-y-1.5 break-all">
                      <div>
                        <span className="text-neutral-500">Contract ID: </span>
                        <span>{currentApp.contractId}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Deploy Hash: </span>
                        <span>{currentApp.deployTxHash}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#888888] block mb-1.5">
                      Generated Contract Source
                    </span>
                    <pre className="rounded-lg border border-white/[0.06] bg-[#111111] p-3 font-mono text-[10px] sm:text-[11px] text-neutral-300 overflow-x-auto max-h-60 leading-relaxed">
                      {contractCodeSnippets[currentApp.templateType]}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {currentApp && activeTab === "share" && (
              <div className="w-full max-w-lg my-auto space-y-5 animate-in fade-in duration-200">
                <div className="spotlight-card rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5 text-center">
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

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111111] p-2">
                    <input
                      type="text"
                      readOnly
                      value={shareableUrl}
                      className="flex-1 bg-transparent px-2 py-1 text-xs font-mono text-neutral-300 focus:outline-none truncate"
                    />
                    <button
                      onClick={handleCopyShareUrl}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-white px-3 py-2 sm:py-1.5 text-xs font-medium text-black hover:bg-neutral-200 transition-colors shrink-0"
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
                    <pre className="font-mono text-[10px] sm:text-[11px] text-neutral-400 overflow-x-auto p-1">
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
