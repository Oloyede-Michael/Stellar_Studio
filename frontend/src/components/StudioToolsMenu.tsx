"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Blocks,
  Bookmark,
  ChevronDown,
  Code2,
  Fingerprint,
  Globe,
  House,
  Layers3,
  Wallet,
} from "lucide-react";

export const tools = {
  overview: {
    title: "Stellar tools",
    description:
      "Inspect accounts, build transactions, and explore the network.",
  },
  saved: {
    title: "Saved references",
    description: "Open saved Testnet transaction hashes and contract IDs.",
  },
  account: {
    title: "Account lookup",
    description:
      "Find the balances, trustlines, and sequence number for a Testnet account.",
  },
  fund: {
    title: "Fund Testnet account",
    description: "Request test XLM from Stellar Friendbot.",
  },
  keypair: {
    title: "Create keypair",
    description:
      "Generate an Ed25519 keypair in this browser for Testnet development.",
  },
  muxed: {
    title: "Muxed accounts",
    description:
      "Create an M-address from a base account and ID, or read an existing M-address.",
  },
  payment: {
    title: "Build transaction",
    description:
      "Prepare an XLM or issued-asset payment, or manage a trustline.",
  },
  transaction: {
    title: "Import & review XDR",
    description:
      "Inspect a transaction envelope, simulate Soroban calls, or sign and submit on Testnet.",
  },
  "fee-bump": {
    title: "Fee bump",
    description:
      "Wrap a signed transaction to pay its fee from another account.",
  },
  "xdr-decode": {
    title: "XDR to JSON",
    description: "Decode base64 Stellar XDR into SEP-51 JSON.",
  },
  "xdr-encode": {
    title: "JSON to XDR",
    description: "Encode SEP-51 JSON as base64 XDR.",
  },
  "xdr-diff": {
    title: "Compare XDR",
    description:
      "See which decoded fields differ between two values of the same XDR type.",
  },
  rpc: {
    title: "RPC explorer",
    description: "Run read and simulation requests against Stellar Testnet.",
  },
  horizon: {
    title: "Horizon explorer",
    description:
      "Query classic Stellar data such as accounts, ledgers, assets, and payments.",
  },
  contract: {
    title: "Inspect contract",
    description:
      "Read deployed contract methods and their argument and return types.",
  },
  deploy: {
    title: "Deploy a build",
    description:
      "Open a verified Studio build to simulate and deploy it to Testnet.",
  },
  message: {
    title: "Sign & verify message",
    description:
      "Sign a message with a supported wallet or verify a SEP-53 signature.",
  },
} as const;
export type ToolId = keyof typeof tools;

export const groups = [
  { label: "Saved", icon: Bookmark, ids: ["saved"] },
  {
    label: "Accounts",
    icon: Wallet,
    ids: ["account", "fund", "keypair", "muxed"],
  },
  {
    label: "Transactions",
    icon: Layers3,
    ids: ["payment", "transaction", "fee-bump"],
  },
  {
    label: "XDR tools",
    icon: Code2,
    ids: ["xdr-decode", "xdr-encode", "xdr-diff"],
  },
  { label: "API explorer", icon: Globe, ids: ["rpc", "horizon"] },
  { label: "Smart contracts", icon: Blocks, ids: ["contract", "deploy"] },
  { label: "Messages", icon: Fingerprint, ids: ["message"] },
] as const;

export function toolLink(id: ToolId) {
  return `/dashboard/tools#${id}`;
}

export function StudioHomeLink({
  current,
  open,
}: {
  current?: boolean;
  open?: () => void;
}) {
  return (
    <Link
      href="/dashboard"
      data-sky-target=""
      aria-current={current ? "page" : undefined}
      onNavigate={open ? (event) => {
        event.preventDefault();
        open();
      } : undefined}
      className="studio-project mb-3 flex items-center gap-2.25 rounded-lg border border-transparent p-2.25 text-[13px]"
    >
      <House size={16} className="shrink-0 text-[#a993c9]" aria-hidden="true" />
      Home
    </Link>
  );
}

export function StudioToolsMenu({
  current,
  choose,
  allow,
}: {
  current?: ToolId;
  choose?: (id: ToolId) => void;
  allow?: () => boolean;
}) {
  function select(event: React.MouseEvent<HTMLAnchorElement>, id: ToolId) {
    if (allow && !allow()) {
      event.preventDefault();
      return;
    }
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
      choose?.(id);
  }

  return (
    /*
     * studio-tools-menu:
     *   mt-[12px] pt-[12px] grid gap-[3px] border-t border-[#292431]
     *
     * Hover/active/open states handled by globals.css via
     * .studio-tools-menu selectors.
     */
    <nav
      aria-label="Stellar tools"
      className="studio-tools-menu mt-3 pt-3 grid gap-0.75 border-t border-[#292431]"
    >
      {/* studio-menu-root */}
      <Link
        className="flex items-center justify-between gap-2 rounded-[7px] px-2 py-2 text-[13px] cursor-pointer font-[650]"
        href={toolLink("overview")}
        data-sky-target=""
        scroll={false}
        onClick={(event) => select(event, "overview")}
        aria-current={current === "overview" ? "page" : undefined}
      >
        Stellar tools <ArrowUpRight size={13} />
      </Link>

      {groups.map(({ label, icon: Icon, ids }) => (
        <details
          key={label}
          open={ids.some((id) => id === current) || undefined}
        >
          {/* studio-tools-menu summary */}
          <summary data-sky-target="" className="flex items-center gap-2 rounded-[7px] px-2 py-2 text-[13px] cursor-pointer">
            <Icon size={15} />
            {label}
            {/* studio-menu-chevron: transition handled by globals.css */}
            <ChevronDown
              size={13}
              className="studio-menu-chevron ml-auto transition-transform duration-150 ease-[ease]"
            />
          </summary>
          {ids.map((id) => (
            /* studio-tools-menu details a */
            <Link
              key={id}
              className="block px-2 py-1.5 pl-7.5 rounded-[7px] text-[12px] text-[#c7b6d5]"
              href={toolLink(id)}
              data-sky-target=""
              scroll={false}
              onClick={(event) => select(event, id)}
              aria-current={current === id ? "page" : undefined}
            >
              {tools[id].title}
            </Link>
          ))}
        </details>
      ))}
    </nav>
  );
}
