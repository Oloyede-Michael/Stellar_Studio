"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen } from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import { groups, StudioToolsMenu, toolLink, tools, type ToolId } from "@/components/StudioToolsMenu";
import { AccountTools } from "@/components/tools/AccountTools";
import { ContractInspector, HorizonExplorer, RpcExplorer, SavedReferences, XdrTool } from "@/components/tools/ExplorerTools";
import { MessageTool, TransactionTools } from "@/components/tools/TransactionTools";
import "../workspace.css";

function readTool(): ToolId {
  const id = window.location.hash.slice(1);
  return Object.hasOwn(tools, id) ? id as ToolId : "overview";
}

function ToolView({ id, choose }: { id: ToolId; choose: (id: ToolId) => void }) {
  switch (id) {
    case "overview":
      return <div className="studio-tool-cards">
        {groups.map(({ label, icon: Icon, ids }) => <section className="studio-tool-card" key={label}>
          <h2><Icon size={17} />{label}</h2>
          {ids.map((tool) => <Link key={tool} href={toolLink(tool)} scroll={false} onClick={() => choose(tool)}>
            {tools[tool].title}<ArrowRight size={13} />
          </Link>)}
        </section>)}
      </div>;
    case "saved": return <SavedReferences />;
    case "account":
    case "fund":
    case "keypair":
    case "muxed": return <AccountTools tool={id} />;
    case "payment":
    case "transaction":
    case "fee-bump": return <TransactionTools mode={id} />;
    case "xdr-decode": return <XdrTool mode="decode" />;
    case "xdr-encode": return <XdrTool mode="encode" />;
    case "xdr-diff": return <XdrTool mode="diff" />;
    case "rpc": return <RpcExplorer />;
    case "horizon": return <HorizonExplorer />;
    case "contract": return <ContractInspector />;
    case "message": return <MessageTool />;
    case "deploy": return <div className="studio-tool-form">
      <p className="studio-tool-note">Choose a project, run Build &amp; test, then open Deployment options to review the Wasm upload and contract creation.</p>
      <Link className="studio-button studio-primary w-fit" href="/dashboard">Open projects <ArrowRight size={15} /></Link>
    </div>;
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

  return <div className="studio-shell">
    <StudioHeader />
    <div className="studio-grid">
      <aside className="studio-sidebar">
        <Link className="studio-project" href="/dashboard"><FolderOpen size={16} /> Projects</Link>
        <StudioToolsMenu current={id} choose={choose} />
      </aside>
      <main className="studio-main">
        <div className="studio-heading"><div><h1>{tools[id].title}</h1><p>{tools[id].description}</p></div></div>
        <ToolView key={id} id={id} choose={choose} />
      </main>
    </div>
  </div>;
}
