"use client";

import React from "react";
import {
  ArrowRight,
  Code2,
  Fingerprint,
  Layers3,
  MessageSquare,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { BrandIcon } from "@/components/brand-logo";

const tiers = [
  { icon: Sparkles, label: "Free", active: true },
  { icon: Zap, label: "Pro", active: false },
  { icon: Layers3, label: "Team", active: false },
];

const features = [
  {
    id: "prompt",
    eyebrow: "PROMPT ENGINE",
    title: "Chat that builds",
    description:
      "Just describe what you need, and Stellar Studio will generate the interface and Soroban contract logic to match.",
    span: "col-span-1 row-span-1",
    variant: "chat" as const,
  },
  {
    id: "tiers",
    eyebrow: "FLEXIBLE PLANS",
    title: "Start without\ntoken costs",
    description: "Build and iterate at no cost on Testnet.",
    span: "col-span-1 row-span-1",
    variant: "tiers" as const,
  },
  {
    id: "canvas",
    eyebrow: "VISUAL BUILDER",
    title: "Design Freely",
    description:
      "Explore and tweak designs visually, then deploy the interface directly to your app.",
    span: "col-span-1 row-span-1",
    variant: "canvas" as const,
  },
  {
    id: "routing",
    eyebrow: "SMART CONTRACTS",
    title: "The right contract for every task",
    description:
      "Intelligent code generation creates optimised Soroban contracts, reducing gas costs by up to 60%.",
    span: "col-span-1 row-span-1",
    variant: "routing" as const,
  },
];

function TierBadge({
  icon: Icon,
  label,
  active,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
        active
          ? "bg-violet-500/20 text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.15)]"
          : "text-neutral-400 hover:text-neutral-200"
      }`}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </div>
  );
}

function FeatureCard({
  eyebrow,
  title,
  description,
  variant,
}: {
  eyebrow: string;
  title: string;
  description: string;
  span: string;
  variant: "chat" | "tiers" | "canvas" | "routing";
}) {
  return (
    <div className="meet-card group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0a0a0a] p-0 transition-all duration-300 hover:border-violet-400/20 hover:shadow-[0_8px_40px_rgba(139,92,246,0.08)]">
      <div className="flex h-full flex-col">
        {/* Visual area */}
        <div className="relative min-h-[180px] overflow-hidden sm:min-h-[200px]">
          {variant === "tiers" && (
            <div className="flex h-full flex-col items-start justify-center gap-2 px-6 py-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                {eyebrow}
              </span>
              <h3 className="mt-1 whitespace-pre-line text-xl font-medium tracking-tight text-neutral-100 sm:text-2xl">
                {title}
              </h3>
              <p className="text-xs text-neutral-500">{description}</p>
              <div className="mt-3 flex flex-col gap-1.5">
                {tiers.map((t) => (
                  <TierBadge key={t.label} {...t} />
                ))}
              </div>
            </div>
          )}

          {variant === "chat" && (
            <div className="flex h-full flex-col px-6 py-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                {eyebrow}
              </span>
              <h3 className="mt-2 text-xl font-medium tracking-tight text-neutral-100 sm:text-2xl">
                {title}
              </h3>
              <p className="mt-1.5 text-xs text-neutral-500">{description}</p>
              <div className="mt-auto space-y-2.5 pt-4">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/15">
                    <BrandIcon size={12} className="text-violet-300" />
                  </div>
                  <div className="rounded-lg rounded-tl-none bg-white/[0.04] px-3 py-2 text-xs text-neutral-300">
                    Great! Here&apos;s the plan…
                  </div>
                </div>
                <div className="flex items-start justify-end gap-2.5">
                  <div className="rounded-lg rounded-tr-none bg-violet-500/[0.12] px-3 py-2 text-xs text-neutral-200">
                    I have an idea to create a savings pool.
                  </div>
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08]">
                    <Fingerprint className="h-3 w-3 text-neutral-400" />
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/15">
                    <BrandIcon size={12} className="text-violet-300" />
                  </div>
                  <div className="rounded-lg rounded-tl-none bg-white/[0.04] px-3 py-2 text-xs text-neutral-300">
                    Perfect! Let&apos;s create a project from here!
                  </div>
                </div>
              </div>
            </div>
          )}

          {variant === "canvas" && (
            <div className="flex h-full flex-col px-6 py-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                {eyebrow}
              </span>
              <h3 className="mt-2 text-xl font-medium tracking-tight text-neutral-100 sm:text-2xl">
                {title}
              </h3>
              <p className="mt-1.5 text-xs text-neutral-500">{description}</p>
              <div className="mt-auto flex items-center gap-3 pt-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-white/[0.07] bg-gradient-to-br from-violet-900/20 to-transparent">
                  <Paintbrush className="h-7 w-7 text-violet-300/60" />
                </div>
                <div className="flex h-20 flex-1 items-center justify-center rounded-lg border border-white/[0.07] bg-gradient-to-br from-indigo-900/15 to-transparent">
                  <Code2 className="h-7 w-7 text-indigo-300/50" />
                </div>
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 self-start rounded-md border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400 transition-colors hover:text-neutral-200">
                Explore a new vibe
              </div>
            </div>
          )}

          {variant === "routing" && (
            <div className="relative flex h-full flex-col overflow-hidden px-6 py-6">
              {/* Accent gradient */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-violet-500/[0.12] blur-[60px]"
              />
              <span className="relative font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                {eyebrow}
              </span>
              <h3 className="relative mt-2 text-xl font-medium tracking-tight text-neutral-100 sm:text-2xl">
                {title}
              </h3>
              <p className="relative mt-1.5 text-xs text-neutral-500">
                {description}
              </p>
              <div className="relative mt-auto grid grid-cols-3 gap-2 pt-4">
                {[ShieldCheck, MessageSquare, Layers3].map((Icon, i) => (
                  <div
                    key={i}
                    className="flex h-14 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.02]"
                  >
                    <Icon className="h-5 w-5 text-violet-300/40" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MeetStellarStudio() {
  return (
    <section
      aria-labelledby="meet-title"
      className="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28"
    >
      {/* Light background treatment */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(139,92,246,0.06),transparent_60%)]"
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Heading */}
        <div className="text-center">
          <h2
            id="meet-title"
            className="text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl lg:text-5xl"
          >
            Meet{" "}
            <span className="bg-gradient-to-r from-violet-300 to-violet-500 bg-clip-text text-transparent">
              Stellar Studio
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-neutral-400 sm:text-base">
            Maximize building on Stellar
          </p>
        </div>

        {/* Bento grid */}
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-2">
          {features.map((f) => (
            <FeatureCard key={f.id} {...f} />
          ))}
        </div>

        {/* CTA row */}
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <button className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-6 text-sm font-medium text-violet-200 transition-all hover:bg-violet-500/20">
            Try Free Mode
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <a
            href="#how-it-works"
            className="inline-flex items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-white"
          >
            Read the documentation
          </a>
        </div>
      </div>
    </section>
  );
}
