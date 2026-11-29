import Link from "next/link";
import {
  ArrowRight,
  Box,
  Fingerprint,
  Hash,
  Layers3,
  Wallet,
} from "lucide-react";
import { toolLink, tools, type ToolId } from "@/components/StudioToolsMenu";
import type { ProjectTemplate } from "@/services/workspace";

const templateIcons = {
  starter: Fingerprint,
  counter: Hash,
  "loan-requests": Wallet,
};

const shortcuts = [
  { id: "fund", icon: Wallet },
  { id: "payment", icon: Layers3 },
  { id: "contract", icon: Box },
] as const satisfies ReadonlyArray<{ id: ToolId; icon: typeof Wallet }>;

export function DashboardHome({
  templates,
  working,
  building,
  create,
  allowTools,
}: {
  templates: ProjectTemplate[];
  working: boolean;
  building: boolean;
  create: (template: ProjectTemplate) => void;
  allowTools: () => boolean;
}) {
  return (
    <div className="mx-auto grid max-w-280 gap-9 py-[clamp(12px,3vw,40px)]">
      <div className="grid min-h-32 content-center gap-2.5 sm:min-h-42">
        <h1 className="text-[clamp(34px,5vw,60px)] leading-[1.05] font-semibold tracking-[-0.055em]">
          Build on Stellar
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-[#d2c5df] sm:text-base">
          Start with a Soroban contract, make it your own, and test it in your workspace.
        </p>
      </div>

      <section aria-labelledby="home-templates" className="grid gap-3">
        <h2 id="home-templates" className="text-lg font-semibold">
          Start from a template
        </h2>
        {templates.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const Icon = templateIcons[template.id as keyof typeof templateIcons] ?? Box;
              return (
                <button
                  key={template.id}
                  type="button"
                  data-sky-target=""
                  disabled={working || building}
                  onClick={() => create(template)}
                  className="grid min-h-37 content-start gap-3 rounded-xl border border-[#463457] bg-[#171021]/85 p-4 text-left transition-colors enabled:cursor-pointer enabled:hover:border-[#946bbc] enabled:hover:bg-[#271b37]/90 disabled:opacity-60 motion-reduce:transition-none"
                >
                  <span className="flex items-center justify-between gap-2 text-[#cdb2f8]">
                    <Icon size={21} aria-hidden="true" />
                    <ArrowRight size={17} aria-hidden="true" />
                  </span>
                  <span className="grid gap-1">
                    <span className="text-[15px] font-semibold">{template.name}</span>
                    <span className="text-sm leading-snug text-[#c9bdd5]">{template.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[#c9bdd5]" role="status">
            {working ? "Loading templates…" : "Templates are currently unavailable."}
          </p>
        )}
      </section>

      <section aria-labelledby="home-tools" className="grid gap-3">
        <h2 id="home-tools" className="text-lg font-semibold">Stellar tools</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map(({ id, icon: Icon }) => (
            <Link
              key={id}
              href={toolLink(id)}
              scroll={false}
              data-sky-target=""
              onNavigate={(event) => {
                if (!allowTools()) event.preventDefault();
              }}
              className="flex items-center gap-2.5 rounded-lg border border-[#392b49] bg-[#171021]/75 p-3 text-sm text-[#e6d7f8] transition-colors hover:border-[#946bbc] hover:bg-[#271b37]/90 motion-reduce:transition-none"
            >
              <Icon size={16} aria-hidden="true" className="shrink-0 text-[#c9a8f3]" />
              {tools[id].title}
              <ArrowRight size={15} aria-hidden="true" className="ml-auto shrink-0" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
