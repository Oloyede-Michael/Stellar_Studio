"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import {
  groups,
  StudioHomeLink,
  StudioToolsMenu,
  toolLink,
  tools,
  type ToolId,
} from "@/components/StudioToolsMenu";
import { AccountTools } from "@/components/tools/AccountTools";
import {
  ContractInspector,
  HorizonExplorer,
  RpcExplorer,
  SavedReferences,
  XdrTool,
} from "@/components/tools/ExplorerTools";
import {
  MessageTool,
  TransactionTools,
} from "@/components/tools/TransactionTools";
import { Button } from "@/components/ui/button";

function readTool(): ToolId {
  const id = window.location.hash.slice(1);
  return Object.hasOwn(tools, id) ? (id as ToolId) : "overview";
}

function ToolView({
  id,
  choose,
}: {
  id: ToolId;
  choose: (id: ToolId) => void;
}) {
  switch (id) {
    case "overview":
      return (
        /* studio-tool-cards */
        <div className="grid grid-cols-[repeat(auto-fit,minmax(215px,1fr))] gap-3 max-w-262.5">
          {groups.map(({ label, icon: Icon, ids }) => (
            /* studio-tool-card */
            <section
              className="studio-glass studio-tool-card grid gap-0.5 p-4.5 border border-[#b990ed]/20 rounded-xl content-start"
              key={label}
            >
              {/* studio-tool-card h2 */}
              <h2 className="flex items-center gap-2 text-[14px] font-[650] pb-2 text-[#dfccff]">
                <Icon size={17} />
                {label}
              </h2>
              {ids.map((tool) => (
                /* studio-tool-card a — hover handled by globals.css */
                <Link
                  key={tool}
                  className="flex justify-between items-center gap-1.5 px-1.25 py-1.75 text-[#d6c9e1] text-[13px]"
                  href={toolLink(tool)}
                  data-sky-target=""
                  scroll={false}
                  onClick={() => choose(tool)}
                >
                  {tools[tool].title}
                  <ArrowRight size={13} />
                </Link>
              ))}
            </section>
          ))}
        </div>
      );
    case "saved":
      return <SavedReferences />;
    case "account":
    case "fund":
    case "keypair":
    case "muxed":
      return <AccountTools tool={id} />;
    case "payment":
    case "transaction":
    case "fee-bump":
      return <TransactionTools mode={id} />;
    case "xdr-decode":
      return <XdrTool mode="decode" />;
    case "xdr-encode":
      return <XdrTool mode="encode" />;
    case "xdr-diff":
      return <XdrTool mode="diff" />;
    case "rpc":
      return <RpcExplorer />;
    case "horizon":
      return <HorizonExplorer />;
    case "contract":
      return <ContractInspector />;
    case "message":
      return <MessageTool />;
    case "deploy":
      return (
        /* studio-tool-form */
        <div className="studio-glass grid gap-3.5 p-4.5 border border-[#b990ed]/20 rounded-xl max-w-218.75">
          {/* studio-tool-note */}
          <p className="text-[#bcadc8] text-[13px] leading-[1.55]">
            Choose a project, run Build &amp; test, then open Deployment options
            to review the Wasm upload and contract creation.
          </p>
          <Button asChild variant="primary" className="w-fit">
            <Link href="/dashboard" data-sky-target="">
              Open projects <ArrowRight size={15} />
            </Link>
          </Button>
        </div>
      );
  }
}

export default function ToolsPage() {
  const [id, setId] = useState<ToolId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const restore = () => setId(readTool());
    restore();
    window.addEventListener("hashchange", restore);
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("hashchange", restore);
      window.removeEventListener("popstate", restore);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  function choose(next: ToolId) {
    setId(next);
    setMobileMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }

  return (
    /* studio-shell */
    <div className="studio-shell flex flex-col h-full overflow-hidden text-[#f1edf7]">
      <StudioHeader
        menuOpen={mobileMenuOpen}
        onMenuToggle={() => setMobileMenuOpen((open) => !open)}
      />
      {/* studio-grid */}
      <div className="studio-grid grid grid-cols-[224px_minmax(0,1fr)] flex-1 min-h-0 overflow-hidden">
        {mobileMenuOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/65 backdrop-blur-xs min-[721px]:hidden"
          />
        )}
        {/* studio-sidebar */}
        <aside
          className={`studio-sidebar studio-glass min-w-0 p-[19px_14px] border-r border-[#b990ed]/20 h-full overflow-y-auto scrollbar-thin shrink-0 max-[720px]:fixed max-[720px]:inset-y-0 max-[720px]:left-0 max-[720px]:z-40 max-[720px]:w-[min(280px,82vw)] max-[720px]:bg-[#110c19]/95 max-[720px]:shadow-[12px_0_36px_rgba(0,0,0,0.65)] max-[720px]:transition-transform max-[720px]:duration-200 max-[720px]:ease-out ${
            mobileMenuOpen
              ? "max-[720px]:translate-x-0"
              : "max-[720px]:-translate-x-full max-[720px]:pointer-events-none"
          }`}
        >
          <div className="hidden max-[720px]:flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#b990ed]/15">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#c9a8f3]">
              Menu
            </span>
            <Button
              type="button"
              size="sm"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="size-7.5 p-0"
            >
              <X size={15} />
            </Button>
          </div>
          <StudioHomeLink />
          <StudioToolsMenu current={id} choose={choose} />
        </aside>
        {/* studio-main */}
        <main ref={mainRef} className="studio-main min-w-0 flex-1 p-[clamp(16px,3vw,34px)] h-full overflow-y-auto scrollbar-thin">
          {/* studio-heading */}
          <div className="flex justify-between items-center gap-3 mb-4.75">
            <div className="min-w-0">
              <h1 className="text-[clamp(23px,3.5vw,37px)] font-[650] tracking-[-0.045em] wrap-anywhere">
                {tools[id].title}
              </h1>
              <p className="text-[13px] text-[#b7aebf]">
                {tools[id].description}
              </p>
            </div>
          </div>
          <ToolView key={id} id={id} choose={choose} />
        </main>
      </div>
    </div>
  );
}
