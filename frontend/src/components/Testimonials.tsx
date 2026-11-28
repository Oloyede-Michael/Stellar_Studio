"use client";

import React from "react";

const testimonials = [
  {
    quote:
      "Stellar Studio made it incredibly easy to go from an idea to a working Soroban app. What used to take days now takes minutes.",
    name: "Amara Osei",
    role: "Blockchain Developer",
    avatar: "AO",
    accentColor: "bg-violet-500",
  },
  {
    quote:
      "The transaction simulation feature gave us the confidence to test complex multi-step flows without worrying about losing funds on testnet.",
    name: "David Chen",
    role: "Lead Engineer at PayFlow",
    avatar: "DC",
    accentColor: "bg-emerald-500",
  },
  {
    quote:
      "We onboarded three new developers who had never touched Stellar before. Within an hour, they each had a working dApp. That's the power of this tool.",
    name: "Maria Santos",
    role: "CTO, NovaPay",
    avatar: "MS",
    accentColor: "bg-blue-500",
  },
  {
    quote:
      "The simplicity of going from a natural language prompt to a deployed contract is unmatched. Stellar Studio removes so much friction from the process.",
    name: "James Mwangi",
    role: "Founder, ChainCraft Labs",
    avatar: "JM",
    accentColor: "bg-orange-500",
  },
  {
    quote:
      "I've used many blockchain development tools, but Stellar Studio is the first one that actually feels like it was designed for builders, not just engineers.",
    name: "Elena Petrov",
    role: "Product Designer",
    avatar: "EP",
    accentColor: "bg-pink-500",
  },
  {
    quote:
      "Being able to preview and simulate everything before deploying gave our team the confidence we needed to move fast without breaking things.",
    name: "Kwame Asante",
    role: "Co-founder, StellarPay Africa",
    avatar: "KA",
    accentColor: "bg-indigo-500",
  },
];

function TestimonialCard({
  quote,
  name,
  role,
  avatar,
  accentColor,
}: {
  quote: string;
  name: string;
  role: string;
  avatar: string;
  accentColor: string;
}) {
  return (
    <article className="testimonial-card flex w-[340px] shrink-0 flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111111]/80 p-6 backdrop-blur-sm sm:w-[380px]">
      <p className="text-sm leading-6 text-neutral-300">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="mt-6 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${accentColor} text-xs font-semibold text-white`}
        >
          {avatar}
        </div>
        <div>
          <p className="text-sm font-medium text-neutral-100">{name}</p>
          <p className="text-xs text-neutral-500">{role}</p>
        </div>
      </div>
    </article>
  );
}

export function Testimonials() {
  // Split testimonials into two rows for the dual marquee effect
  const firstRow = testimonials.slice(0, 3);
  const secondRow = testimonials.slice(3, 6);

  return (
    <section
      aria-labelledby="testimonials-title"
      className="relative overflow-hidden border-y border-white/[0.07] bg-[#050505] py-20 sm:py-28"
    >
      {/* Background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[400px] w-[700px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(139,92,246,0.08),transparent_70%)]"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2
          id="testimonials-title"
          className="text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl lg:text-5xl"
        >
          Beyond expectations
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-neutral-400 sm:text-base">
          Stellar Studio is empowering builders to create remarkable onchain
          experiences — from first-time developers to seasoned teams shipping on
          Stellar.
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
                  <TestimonialCard key={t.name} {...t} />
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
                  <TestimonialCard key={t.name} {...t} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
