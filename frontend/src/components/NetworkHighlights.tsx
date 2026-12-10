"use client";

import React from "react";

const highlights = [
  { description: "Write Rust programs with a ready Solana CLI and SBF compiler.", name: "Solana", detail: "Devnet", mark: "SO", accentColor: "bg-teal-700" },
  { description: "Compile and test Move packages with the Sui CLI and the Sui framework.", name: "Sui", detail: "Testnet", mark: "SU", accentColor: "bg-cyan-700" },
  { description: "Use Foundry to compile Solidity contracts and run their tests.", name: "Solidity", detail: "EVM test networks", mark: "EV", accentColor: "bg-slate-700" },
  { description: "Each project starts in an isolated environment with its chain’s tools ready.", name: "Workspaces", detail: "Preinstalled toolchains", mark: "WS", accentColor: "bg-teal-700" },
  { description: "Try your app’s main actions and details in an interactive browser preview.", name: "Previews", detail: "Interactive demos", mark: "UI", accentColor: "bg-cyan-700" },
  { description: "Review the compiled artifact and decide when to publish it to a test network.", name: "Deployments", detail: "Wallet approval", mark: "TX", accentColor: "bg-slate-700" },
];

function HighlightCard({
  description,
  name,
  detail,
  mark,
  accentColor,
}: {
  description: string;
  name: string;
  detail: string;
  mark: string;
  accentColor: string;
}) {
  return (
    <article className="testimonial-card flex w-85 shrink-0 flex-col justify-between rounded-xl border border-white/8 bg-[#111111]/80 p-6 backdrop-blur-sm sm:w-95">
      <p className="text-sm leading-6 text-neutral-300">
        {description}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${accentColor} text-xs font-semibold text-white`}
        >
          {mark}
        </div>
        <div>
          <p className="text-sm font-medium text-neutral-100">{name}</p>
          <p className="text-xs text-neutral-500">{detail}</p>
        </div>
      </div>
    </article>
  );
}

export function NetworkHighlights() {
  // Split testimonials into two rows for the dual marquee effect
  const firstRow = highlights.slice(0, 3);
  const secondRow = highlights.slice(3, 6);

  return (
    <section
      aria-labelledby="testimonials-title"
      className="relative overflow-hidden border-y border-white/[0.07] bg-[#050505] py-20 sm:py-28"
    >
      {/* Background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-100 w-175 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(114,224,220,0.08),transparent_70%)]"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2
          id="testimonials-title"
          className="text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl lg:text-5xl"
        >
          Build on your network
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-neutral-400 sm:text-base">
          Choose the chain for your project. Studio provides the toolchain, tests, and preview in the same workspace.
        </p>
      </div>

      {/* Scrolling testimonial rows */}
      <div className="mt-12 space-y-4 sm:mt-16">
        {/* Row 1 — scrolls left */}
        <div className="testimonial-marquee">
          <div className="testimonial-marquee-track testimonial-marquee-forward">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1}
                className="testimonial-marquee-group"
              >
                {firstRow.map((t) => (
                  <HighlightCard key={t.name} {...t} />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Row 2 — scrolls right */}
        <div className="testimonial-marquee">
          <div className="testimonial-marquee-track testimonial-marquee-reverse">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1}
                className="testimonial-marquee-group"
              >
                {secondRow.map((t) => (
                  <HighlightCard key={t.name} {...t} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
