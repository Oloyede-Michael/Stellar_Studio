"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen } from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import {
  groups,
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

/* ─── Shared class strings ──────────────────────────────────────────────── */
const btn =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";
const btnPrimary =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55";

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
        <div className="grid [grid-template-columns:repeat(auto-fit,minmax(215px,1fr))] gap-[12px] max-w-[1050px]">
          {groups.map(({ label, icon: Icon, ids }) => (
            /* studio-tool-card */
            <section
              className="grid gap-[2px] p-[18px] border border-[#302739] rounded-xl bg-[#110e17] content-start"
              key={label}
            >
              {/* studio-tool-card h2 */}
              <h2 className="flex items-center gap-[8px] text-[14px] font-[650] pb-[8px] text-[#dfccff]">
                <Icon size={17} />
                {label}
              </h2>
              {ids.map((tool) => (
                /* studio-tool-card a — hover handled by globals.css */
                <Link
                  key={tool}
                  className="flex justify-between items-center gap-[6px] px-[5px] py-[7px] text-[#d6c9e1] text-[13px]"
                  href={toolLink(tool)}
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
        <div className="grid gap-[14px] p-[18px] border border-[#302739] rounded-xl bg-[#110e17] max-w-[875px]">
          {/* studio-tool-note */}
          <p className="text-[#bcadc8] text-[13px] leading-[1.55]">
            Choose a project, run Build &amp; test, then open Deployment options
            to review the Wasm upload and contract creation.
          </p>
          <Link className={`${btnPrimary} w-fit`} href="/dashboard">
            Open projects <ArrowRight size={15} />
          </Link>
        </div>
      );
  }
}

export default function ToolsPage() {
  const [id, setId] = useState<ToolId>("overview");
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

  function choose(next: ToolId) {
    setId(next);
    window.scrollTo({ top: 0 });
  }

  return (
    /* studio-shell */
    <div className="studio-shell min-h-screen bg-[#09080c] text-[#f1edf7]">
      <StudioHeader />
      {/* studio-grid */}
      <div className="studio-grid grid [grid-template-columns:224px_minmax(0,1fr)] min-h-[calc(100vh-66px)]">
        {/* studio-sidebar */}
        <aside className="min-w-0 p-[19px_14px] border-r border-[#292431] bg-[#0d0b12]">
          {/* studio-project */}
          <Link
            className="studio-project flex items-center gap-[9px] min-w-0 p-[9px] border border-transparent rounded-lg text-[13px] cursor-pointer"
            href="/dashboard"
          >
            <FolderOpen size={16} className="shrink-0 text-[#a993c9]" />
            Projects
          </Link>
          <StudioToolsMenu current={id} choose={choose} />
        </aside>
        {/* studio-main */}
        <main className="min-w-0 w-full max-w-[1500px] p-[clamp(16px,3vw,34px)]">
          {/* studio-heading */}
          <div className="flex justify-between items-center gap-[12px] mb-[19px]">
            <div>
              <h1 className="text-[clamp(23px,3.5vw,37px)] font-[650] tracking-[-0.045em] [overflow-wrap:anywhere]">
                {tools[id].title}
              </h1>
              <p className="text-[13px] text-[#b7aebf]">{tools[id].description}</p>
            </div>
          </div>
          <ToolView key={id} id={id} choose={choose} />
        </main>
      </div>
    </div>
  );
}
