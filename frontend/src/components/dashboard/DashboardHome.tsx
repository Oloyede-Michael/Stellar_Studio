import Link from "next/link";
import { useRef } from "react";
import {
  ArrowRight,
  Box,
  ClipboardCheck,
  Layers3,
  MessageSquare,
  Users,
  Wallet,
} from "lucide-react";
import { toolLink, tools, type ToolId } from "@/components/StudioToolsMenu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

const examples = [
  {
    title: "Event check-in",
    description: "Let guests check in and see how many people have arrived.",
    prompt: "Make a check-in page for my event. Let each guest check in once, show me how many people have arrived, and let me close check-in. Give me a preview where I can try it as both a guest and the organizer.",
    icon: Users,
  },
  {
    title: "Guestbook",
    description: "Collect short messages and show the most recent ones first.",
    prompt: "Make a simple guestbook. Let each visitor leave one short message and edit their own message. Show the newest messages first. Give me a preview where I can try it as two different visitors.",
    icon: MessageSquare,
  },
  {
    title: "Request board",
    description: "Collect requests and let an organizer decide which to approve.",
    prompt: "Make a request board for my club. Members can submit a short request and see whether it is pending, approved, or declined. Only the club organizer can make a decision. Give me a preview where I can try both roles.",
    icon: ClipboardCheck,
  },
];

const shortcuts = [
  { id: "fund", icon: Wallet },
  { id: "payment", icon: Layers3 },
  { id: "contract", icon: Box },
] as const satisfies ReadonlyArray<{ id: ToolId; icon: typeof Wallet }>;

export function DashboardHome({
  prompt,
  setPrompt,
  canStart,
  startProject,
  allowTools,
}: {
  prompt: string;
  setPrompt: (prompt: string) => void;
  canStart: boolean;
  startProject: (prompt: string) => void;
  allowTools: () => boolean;
}) {
  const promptInput = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="mx-auto grid max-w-280 gap-9 py-[clamp(12px,3vw,40px)]">
      <div className="grid min-h-32 content-center gap-2.5 sm:min-h-42">
        <h1 className="text-[clamp(34px,5vw,60px)] leading-[1.05] font-semibold tracking-[-0.055em]">
          Build on Stellar
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-[#d2c5df] sm:text-base">
          Describe what you want to make, or try an example prompt.
        </p>
      </div>

      <form
        className="studio-glass grid gap-3 rounded-2xl border border-[#b990ed]/25 p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (canStart && prompt.trim()) startProject(prompt.trim());
        }}
      >
        <label htmlFor="home-prompt" className="text-[15px] font-semibold">What do you want to build?</label>
        <Textarea
          ref={promptInput}
          id="home-prompt"
          className="min-h-28 w-full resize-y p-3 leading-relaxed"
          placeholder="Make a check-in page for my event…"
          maxLength={8000}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <Button type="submit" variant="primary" className="justify-self-end" disabled={!canStart || !prompt.trim()}>
          Continue <ArrowRight size={15} aria-hidden="true" />
        </Button>
      </form>

      <section aria-labelledby="home-examples" className="grid gap-3">
        <h2 id="home-examples" className="text-lg font-semibold">Try an example prompt</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {examples.map(({ title, description, prompt: examplePrompt, icon: Icon }) => (
            <button
              key={title}
              type="button"
              data-sky-target=""
              onClick={() => {
                setPrompt(examplePrompt);
                promptInput.current?.focus();
              }}
              className="studio-glass grid min-h-37 cursor-pointer content-start gap-3 rounded-xl border border-[#b990ed]/25 p-4 text-left transition-colors hover:border-[#946bbc] hover:bg-[#271b37]/30 motion-reduce:transition-none"
            >
              <span className="flex items-center justify-between gap-2 text-[#cdb2f8]">
                <Icon size={21} aria-hidden="true" />
                <ArrowRight size={17} aria-hidden="true" />
              </span>
              <span className="grid gap-1">
                <span className="text-[15px] font-semibold">{title}</span>
                <span className="text-sm leading-snug text-[#c9bdd5]">{description}</span>
              </span>
            </button>
          ))}
        </div>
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
