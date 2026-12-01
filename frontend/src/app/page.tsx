"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { useRouter } from "next/navigation";
import { Testimonials } from "@/components/Testimonials";
import { MeetStellarStudio } from "@/components/MeetStellarStudio";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  Fingerprint,
  Layers3,
  Menu,
  PlayCircle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { useWallet } from "@/context/WalletContext";

const steps = [
  {
    number: "01",
    icon: Sparkles,
    title: "Start with an idea",
    description:
      "Describe the experience you want to build. Your prompt becomes a working interface and the Soroban logic behind it.",
  },
  {
    number: "02",
    icon: PlayCircle,
    title: "Make it yours",
    description:
      "Preview the app, refine the experience, and simulate transactions before anything is signed.",
  },
  {
    number: "03",
    icon: Rocket,
    title: "Ship on Stellar",
    description:
      "Deploy to Testnet and share a live link. No infrastructure setup or smart-contract boilerplate required.",
  },
];

const features = [
  {
    icon: Code2,
    eyebrow: "GENERATE",
    title: "From prompt to product",
    description:
      "Turn a plain-English idea into a polished app with the contract logic to make it work.",
  },
  {
    icon: ShieldCheck,
    eyebrow: "UNDERSTAND",
    title: "Know before you sign",
    description:
      "See what a transaction will do with a clear, pre-execution simulation of the changes.",
  },
  {
    icon: Layers3,
    eyebrow: "DEPLOY",
    title: "Built for the Stellar network",
    description:
      "Take your project from a local preview to a shareable Stellar Testnet app in a few steps.",
  },
];

const ideaLanes = [
  {
    className: "idea-marquee-forward",
    ideas: [
      {
        icon: Layers3,
        category: "COMMUNITY FUND",
        title: "Give a shared goal a home.",
        description:
          "Collect contributions, track progress, and make every transaction easy to understand.",
      },
      {
        icon: Fingerprint,
        category: "MEMBERSHIP",
        title: "Make membership feel effortless.",
        description:
          "Build a wallet-connected experience for joining, contributing, and keeping members in the loop.",
      },
      {
        icon: ShieldCheck,
        category: "MILESTONE PAYMENTS",
        title: "See each step before it happens.",
        description:
          "Shape a milestone-based payment flow and preview the transaction before signing.",
      },
    ],
  },
  {
    className: "idea-marquee-reverse",
    ideas: [
      {
        icon: Sparkles,
        category: "CREATOR PERKS",
        title: "Bring your community closer.",
        description:
          "Create a simple home for exclusive perks, supporter contributions, and member updates.",
      },
      {
        icon: Rocket,
        category: "LOCAL MARKETPLACE",
        title: "Turn a local idea into an app.",
        description:
          "Explore a marketplace concept with a clear path from discovery to a Stellar payment.",
      },
      {
        icon: Code2,
        category: "GROUP SAVINGS",
        title: "Make collective progress visible.",
        description:
          "Give a group a shared savings goal with a live view of contributions and progress.",
      },
    ],
  },
];

const navigationMenus = [
  {
    label: "Features",
    items: [
      {
        title: "Prompt to app",
        description: "Turn a plain-English idea into a working experience.",
      },
      {
        title: "Transaction simulation",
        description: "Understand the changes before you sign.",
      },
      {
        title: "Stellar deployment",
        description: "Preview and ship on Stellar Testnet.",
      },
    ],
  },
  {
    label: "Company",
    items: [
      {
        title: "About Stellar Studio",
        description: "A creative workspace for building on Stellar.",
      },
      {
        title: "Built for Stellar",
        description: "Designed around the Stellar and Soroban ecosystem.",
      },
    ],
  },
  {
    label: "Help",
    items: [
      {
        title: "Getting started",
        description: "Go from your first prompt to a live preview.",
      },
      {
        title: "Wallets and passkeys",
        description: "Choose how you want to connect and sign in.",
      },
      {
        title: "Transaction safety",
        description: "Learn how pre-execution simulation works.",
      },
    ],
  },
  {
    label: "AI",
    items: [
      {
        title: "Describe your idea",
        description: "Tell the studio what you want your app to do.",
      },
      {
        title: "Generate and refine",
        description: "Shape the interface and logic around your needs.",
      },
    ],
  },
  {
    label: "Pricing",
    items: [
      {
        title: "Start on Testnet",
        description: "No credit card required to get started.",
      },
      {
        title: "Pricing details",
        description: "More information coming soon.",
      },
    ],
  },
];

export default function EntryPage() {
  const { walletAddress } = useWallet();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !navRef.current?.contains(event.target)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    mediaQuery.addEventListener("change", handleViewportChange);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      mediaQuery.removeEventListener("change", handleViewportChange);
    };
  }, [mobileMenuOpen]);

  const openWorkspace = () => {
    setMobileMenuOpen(false);
    router.push("/dashboard");
  };

  const truncated = walletAddress
    ? `${walletAddress.substring(0, 4)}...${walletAddress.substring(walletAddress.length - 4)}`
    : null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#000000] text-[#EDEDED] selection:bg-white/20 selection:text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid-pattern opacity-60"
      />

      <header className="relative z-40 mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
          <BrandLogo size={18} />
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/3 px-2.5 py-0.5 text-xs text-neutral-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
            <span className="font-mono text-[11px] text-neutral-300">
              Testnet Live
            </span>
          </div>
        </div>

        <nav
          ref={navRef}
          aria-label="Main navigation"
          className="hidden flex-1 items-center justify-center gap-6 lg:flex xl:gap-7"
        >
          {navigationMenus.map(({ label, items }) => {
            const menuId = `nav-menu-${label.toLowerCase()}`;
            const isOpen = openMenu === label;

            return (
              <div
                key={label}
                className="relative"
                onMouseEnter={() => setOpenMenu(label)}
                onMouseLeave={() => setOpenMenu(null)}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={menuId}
                  onClick={() => setOpenMenu(label)}
                  onFocus={() => setOpenMenu(label)}
                  className={`inline-flex cursor-pointer items-center gap-1 text-[13px] transition-colors ${
                    isOpen ? "text-white" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {label}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div
                    id={menuId}
                    aria-label={`${label} information`}
                    className="absolute left-1/2 top-full z-30 w-[min(320px,calc(100vw-2rem))] -translate-x-1/2 pt-4"
                  >
                    <div className="rounded-xl border border-white/10 bg-[#0b0b0d]/95 p-2 shadow-[0_20px_70px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                      {items.map((item) => (
                        <div
                          key={item.title}
                          className="rounded-lg px-3 py-2.5 transition-colors hover:bg-white/4"
                        >
                          <p className="text-[13px] font-medium text-neutral-200">
                            {item.title}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-neutral-500">
                            {item.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {truncated ? (
            <Link
              href="/dashboard"
              className="hidden items-center gap-2 px-2 py-1.5 text-xs font-mono text-neutral-300 transition-colors hover:text-white lg:flex"
            >
              <span className="text-[#888888]">Connected:</span>
              <span>{truncated}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <button
              onClick={openWorkspace}
              className="hidden cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-neutral-300 transition-colors hover:text-white lg:flex"
            >
              <Fingerprint className="h-3.5 w-3.5 text-neutral-500" />
              <span>Open Studio</span>
            </button>
          )}
          <button
            onClick={openWorkspace}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/8 px-3.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:bg-white/[0.14] sm:h-10 sm:px-4 sm:text-[13px]"
          >
            Get started
            <ArrowRight className="h-3 w-3 opacity-70" />
          </button>
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-landing-menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/6 text-neutral-200 transition-colors hover:bg-white/12 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px] lg:hidden"
            />
            <div
              id="mobile-landing-menu"
              role="dialog"
              aria-label="Mobile navigation"
              className="mobile-nav-zoom absolute left-4 right-4 top-full z-40 mt-2 max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-2xl border border-white/10 bg-[#0b0b0d]/95 p-3 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:left-auto sm:right-6 sm:w-90 lg:hidden"
            >
              <div className="space-y-1">
                {navigationMenus.map(({ label, items }) => {
                  const isExpanded = mobileSection === label;
                  return (
                    <div
                      key={label}
                      className="rounded-xl border border-transparent transition-colors data-[open=true]:border-white/8 data-[open=true]:bg-white/3"
                      data-open={isExpanded}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setMobileSection((prev) => (prev === label ? null : label))
                        }
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-neutral-200 transition-colors hover:bg-white/4 hover:text-white"
                      >
                        <span>{label}</span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`h-4 w-4 text-neutral-400 transition-transform duration-200 ${
                            isExpanded ? "rotate-180 text-white" : ""
                          }`}
                        />
                      </button>
                      {isExpanded && (
                        <div className="space-y-1 px-2 pb-2.5">
                          {items.map((item) => (
                            <div
                              key={item.title}
                              className="rounded-lg px-2.5 py-2 transition-colors hover:bg-white/4"
                            >
                              <p className="text-[13px] font-medium text-neutral-200">
                                {item.title}
                              </p>
                              <p className="mt-0.5 text-xs leading-5 text-neutral-500">
                                {item.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                {truncated ? (
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/3 px-3.5 py-2.5 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Wallet className="h-3.5 w-3.5 text-neutral-400" />
                      <span>Connected: {truncated}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={openWorkspace}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/3 px-3.5 py-2.5 text-[13px] font-medium text-neutral-200 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Fingerprint className="h-4 w-4 text-neutral-400" />
                      <span>Open Studio</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={openWorkspace}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/10 px-4 text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors hover:bg-white/16"
                >
                  <span>Get started</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-80" />
                </button>
              </div>
            </div>
          </>
        )}
      </header>

      <main className="relative z-10">
        <section className="hero-section relative px-4 pb-20 pt-20 sm:px-6 sm:pb-24 sm:pt-28 lg:pt-32">
          <div aria-hidden="true" className="hero-ambient">
            <div className="hero-orbit hero-orbit-one" />
            <div className="hero-orbit hero-orbit-two" />
            <div className="hero-orbit hero-orbit-three" />
            <span className="hero-particle hero-particle-one" />
            <span className="hero-particle hero-particle-two" />
            <span className="hero-particle hero-particle-three" />
            <span className="hero-particle hero-particle-four" />
          </div>

          <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
            <div className="hero-enter mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#090909]/80 px-3 py-1.5 text-xs text-neutral-400 shadow-[0_0_30px_rgba(255,255,255,0.04)] backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              <span className="font-mono text-[11px] text-neutral-300">
                THE STELLAR APP STUDIO
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span>Ideas, meet onchain</span>
            </div>

            <h1 className="hero-enter hero-enter-delay-one max-w-4xl text-4xl font-medium leading-[1.08] tracking-[-0.045em] text-[#F5F5F5] sm:text-6xl lg:text-7xl">
              The fastest way from
              <br className="hidden sm:block" />{" "}
              <span className="hero-title-accent">idea to Stellar app.</span>
            </h1>

            <p className="hero-enter hero-enter-delay-two mt-6 max-w-2xl text-base leading-7 text-[#999999] sm:text-lg sm:leading-8">
              Describe what you want to build. Generate the experience,
              understand every transaction, and deploy to Stellar Testnet—all in
              one studio.
            </p>

            <div className="hero-enter hero-enter-delay-three mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
              <button
                onClick={openWorkspace}
                className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-black transition-all hover:-translate-y-0.5 hover:bg-neutral-200"
              >
                <Fingerprint className="h-4 w-4" />
                <span>Start building</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-70" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/4 px-5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/8"
              >
                See how it works
                <ArrowDown className="h-3.5 w-3.5 text-neutral-400" />
              </a>
            </div>

            <div className="hero-enter hero-enter-delay-three mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                No boilerplate
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                Simulate before signing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-400" />
                Stellar Testnet
              </span>
            </div>
          </div>

          <div className="hero-enter hero-enter-delay-three relative mx-auto mt-16 max-w-5xl sm:mt-20">
            <div aria-hidden="true" className="preview-glow" />
            <div className="product-preview relative overflow-hidden rounded-xl border border-white/12 bg-[#080808] shadow-[0_30px_120px_rgba(0,0,0,0.7)]">
              <div className="flex h-11 items-center gap-2 border-b border-white/8 bg-[#0b0b0b] px-4">
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <div className="mx-auto flex h-6 w-52 items-center justify-center rounded-md border border-white/6 bg-black/40 font-mono text-[9px] text-neutral-600 sm:w-64">
                  studio.stellar.app / untitled-project
                </div>
                <span className="hidden rounded-md border border-emerald-400/20 bg-emerald-400/8 px-2 py-1 font-mono text-[9px] text-emerald-300 sm:inline-flex">
                  TESTNET
                </span>
              </div>

              <div className="grid min-h-75 md:grid-cols-[1fr_1.2fr]">
                <div className="border-b border-white/8 p-5 sm:p-7 md:border-b-0 md:border-r">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Your prompt
                    </span>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300" />
                  </div>
                  <p className="mt-5 max-w-sm text-sm leading-6 text-neutral-300 sm:text-base sm:leading-7">
                    “Build a simple community fund where members can contribute
                    and see the total raised.”
                  </p>
                  <div className="mt-6 flex items-center gap-2 border-t border-white/[0.07] pt-4">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md border border-violet-300/15 bg-violet-300/8">
                      <Sparkles className="h-3.5 w-3.5 text-violet-200" />
                    </div>
                    <div>
                      <p className="text-[11px] text-neutral-300">
                        Studio is building
                      </p>
                      <p className="mt-0.5 font-mono text-[9px] text-neutral-600">
                        Interface · Contract · Preview
                      </p>
                    </div>
                    <span className="ml-auto flex gap-1">
                      <span className="typing-dot" />
                      <span className="typing-dot typing-dot-delay-one" />
                      <span className="typing-dot typing-dot-delay-two" />
                    </span>
                  </div>
                </div>

                <div className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,92,246,0.07),transparent_60%)] p-5 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                      Live preview
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] text-neutral-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Ready to simulate
                    </span>
                  </div>

                  <div className="preview-app-card mx-auto mt-5 max-w-sm rounded-lg border border-white/10 bg-[#0b0b0b] p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-neutral-200">
                          Community fund
                        </p>
                        <p className="mt-1 text-[10px] text-neutral-500">
                          A little goes a long way.
                        </p>
                      </div>
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-300/8">
                        <Layers3 className="h-4 w-4 text-violet-200" />
                      </div>
                    </div>
                    <div className="mt-5 rounded-md border border-white/[0.07] bg-white/2 p-3">
                      <div className="flex items-end justify-between">
                        <span className="text-[10px] text-neutral-500">
                          Total contributed
                        </span>
                        <span className="font-mono text-[10px] text-violet-200">
                          XLM
                        </span>
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-mono text-2xl tracking-tight text-white">
                          2,450
                        </span>
                        <span className="text-[10px] text-neutral-600">
                          from 18 members
                        </span>
                      </div>
                      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                        <div className="preview-progress h-full w-[62%] rounded-full bg-linear-to-r from-violet-400 to-indigo-300" />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[10px] text-neutral-600">
                        Transaction simulation
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                        <Check className="h-3 w-3" />
                        No issues found
                      </span>
                    </div>
                    <div className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-md bg-white text-[11px] font-medium text-black">
                      Contribute XLM
                      <ArrowUpRight className="h-3 w-3" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 bg-[#090909] px-4 py-2.5 sm:px-6">
                <span className="font-mono text-[9px] text-neutral-600">
                  SOROBAN CONTRACT · SIMULATION READY
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-neutral-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Connected to Stellar Testnet
                </span>
              </div>
            </div>
            <p className="mt-4 text-center text-[11px] text-neutral-600">
              From a single prompt to a working, simulated Stellar app.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="idea-showcase-title"
          className="relative overflow-hidden border-y border-white/[0.07] bg-[#050505] py-20 sm:py-24"
        >
          <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-300/80">
              A few ideas in motion
            </p>
            <h2
              id="idea-showcase-title"
              className="mt-4 text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl"
            >
              Imagine it. Then build it.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-neutral-400 sm:text-base">
              Start with a useful idea, shape the experience, and see how it
              could work on Stellar.
            </p>
          </div>

          <div className="mt-10 space-y-4 sm:mt-12">
            {ideaLanes.map(({ className, ideas }) => (
              <div key={className} className="idea-marquee">
                <div className={`idea-marquee-track ${className}`}>
                  {[0, 1].map((copy) => (
                    <div
                      key={copy}
                      aria-hidden={copy === 1}
                      className="idea-marquee-group"
                    >
                      {ideas.map(
                        ({ icon: Icon, category, title, description }) => (
                          <article key={title} className="idea-card">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[9px] tracking-[0.16em] text-neutral-500">
                                SAMPLE IDEA · {category}
                              </span>
                              <Icon className="h-4 w-4 text-violet-200/80" />
                            </div>
                            <h3 className="mt-6 text-base font-medium tracking-tight text-neutral-100 sm:text-lg">
                              {title}
                            </h3>
                            <p className="mt-2 max-w-sm text-xs leading-5 text-neutral-500 sm:text-sm sm:leading-6">
                              {description}
                            </p>
                          </article>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          id="features"
          className="relative border-y border-white/[0.07] bg-white/1.5 px-4 py-20 sm:px-6 sm:py-28"
        >
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-300/80">
                A new way to build
              </p>
              <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] text-white sm:text-4xl lg:text-5xl">
                Your idea deserves more than a prototype.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-neutral-400 sm:text-base">
                Go from a useful first prompt to an onchain experience—with the
                important details visible at every step.
              </p>
            </div>

            <div className="mt-11 grid gap-4 md:grid-cols-3">
              {features.map(
                ({ icon: Icon, eyebrow, title, description }, index) => (
                  <article
                    key={title}
                    className={`feature-card feature-card-${index + 1} spotlight-card rounded-xl p-6 sm:p-7`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/9 bg-white/3">
                        <Icon className="h-4 w-4 text-violet-200" />
                      </div>
                      <span className="font-mono text-[10px] tracking-[0.16em] text-neutral-600">
                        {eyebrow}
                      </span>
                    </div>
                    <h3 className="mt-7 text-base font-medium tracking-tight text-[#EDEDED]">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[#888888]">
                      {description}
                    </p>
                  </article>
                ),
              )}
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="relative px-4 py-20 sm:px-6 sm:py-28"
        >
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-300/80">
                  Three steps. One studio.
                </p>
                <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] text-white sm:text-4xl">
                  Build with confidence.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-neutral-500">
                Keep the creative momentum. Stellar Studio handles the path from
                your first idea to a testable app.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {steps.map(({ number, icon: Icon, title, description }) => (
                <article
                  key={number}
                  className="workflow-card relative rounded-xl border border-white/8 bg-[#080808] p-6 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs tracking-[0.12em] text-neutral-600">
                      {number}
                    </span>
                    <Icon className="h-4 w-4 text-neutral-500" />
                  </div>
                  <h3 className="mt-8 text-base font-medium text-neutral-100">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-500">
                    {description}
                  </p>
                  <div className="workflow-line absolute bottom-0 left-6 right-6 h-px sm:left-7 sm:right-7" />
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials section */}
        <Testimonials />

        {/* Meet Stellar Studio section */}
        <MeetStellarStudio />

        {/* Final call to action */}
        <section className="px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="final-cta relative mx-auto max-w-6xl overflow-hidden rounded-2xl border border-white/10 px-6 py-14 text-center sm:px-12 sm:py-20">
            <div aria-hidden="true" className="final-cta-glow" />
            <div className="relative">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/4">
                <Sparkles className="h-5 w-5 text-violet-200" />
              </div>
              <h2 className="mx-auto mt-6 max-w-2xl text-3xl font-medium tracking-[-0.04em] text-white sm:text-5xl">
                Your next idea could be onchain.
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-neutral-400 sm:text-base">
                Bring the idea. Build the first version. See what it can do on
                Stellar.
              </p>
              <button
                onClick={openWorkspace}
                className="mt-8 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-black transition-all hover:-translate-y-0.5 hover:bg-neutral-200"
              >
                <Fingerprint className="h-4 w-4" />
                Get started for free
                <ArrowRight className="h-3.5 w-3.5 opacity-70" />
              </button>
              <p className="mt-4 font-mono text-[10px] text-neutral-600">
                No credit card. Start on Testnet.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Light-themed footer */}
      <footer className="site-footer-light relative z-10">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-6 py-14 sm:grid-cols-4 md:gap-x-8 md:py-16 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1fr] lg:gap-x-12">
          {/* Brand column */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-neutral-100">
                Stellar Studio
              </span>
            </div>
            <p className="mt-4 max-w-65 text-[13px] leading-6 text-neutral-400">
              Stellar Studio is the AI-powered builder that helps you turn your
              ideas into real onchain apps. Describe what you want in natural
              language, then create, preview, and deploy on Stellar.
            </p>
            {/* Social icons */}
            <div className="mt-5 flex items-center gap-2">
              {/* X / Twitter */}
              <a
                href="#"
                aria-label="X (Twitter)"
                className="footer-social-icon"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="currentColor"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              {/* YouTube */}
              <a href="#" aria-label="YouTube" className="footer-social-icon">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="currentColor"
                >
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12z" />
                </svg>
              </a>
              {/* LinkedIn */}
              <a href="#" aria-label="LinkedIn" className="footer-social-icon">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="currentColor"
                >
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" />
                </svg>
              </a>
              {/* GitHub */}
              <a href="#" aria-label="GitHub" className="footer-social-icon">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="currentColor"
                >
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
              </a>
            </div>
          </div>

          {/* Product column */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
              Product
            </h3>
            <a href="#features" className="block text-[13px]">
              Features
            </a>
            <a href="#" className="block text-[13px]">
              AI Builder
            </a>
            <a href="#" className="block text-[13px]">
              Simulation
            </a>
            <a href="#" className="block text-[13px]">
              Deployment
            </a>
            <a href="#" className="block text-[13px]">
              Integrations
            </a>
            <a href="#" className="block text-[13px]">
              Security
            </a>
            <a href="#" className="block text-[13px]">
              Pricing
            </a>
          </div>

          {/* Resources column */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
              Resources
            </h3>
            <a href="#" className="block text-[13px]">
              Templates
            </a>
            <a href="#" className="block text-[13px]">
              Gallery
            </a>
            <a href="#" className="block text-[13px]">
              Documentation
            </a>
            <a href="#" className="block text-[13px]">
              Blog
            </a>
            <a href="#" className="block text-[13px]">
              Community
            </a>
            <a href="#" className="block text-[13px]">
              Support
            </a>
            <a href="#" className="block text-[13px]">
              Status
            </a>
          </div>

          {/* Company column */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
              Company
            </h3>
            <a href="#" className="block text-[13px]">
              About
            </a>
            <a href="#" className="block text-[13px]">
              Careers
            </a>
            <a href="#" className="block text-[13px]">
              Newsroom
            </a>
            <a href="#" className="block text-[13px]">
              Partners
            </a>
            <a href="#" className="block text-[13px]">
              Brand kit
            </a>
            <a href="#" className="block text-[13px]">
              Contact us
            </a>
          </div>

          {/* Legal column */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
              Legal
            </h3>
            <a href="#" className="block text-[13px]">
              Terms of service
            </a>
            <a href="#" className="block text-[13px]">
              Privacy policy
            </a>
            <a href="#" className="block text-[13px]">
              Pro agreement
            </a>
            <a href="#" className="block text-[13px]">
              Enterprise agreement
            </a>
            <a href="#" className="block text-[13px]">
              Data processing
            </a>
            <a href="#" className="block text-[13px]">
              Report abuse
            </a>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/8">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-5 text-[12px] text-neutral-500 sm:flex-row">
            <p>All rights reserved. Copyright © 2026 Stellar Studio, Inc.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
