"use client";

import { useState } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useWallet } from "@/context/WalletContext";

const btn =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";

export function StudioHeader() {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);

  return (
    /* studio-topbar */
    <header className="studio-topbar min-h-[66px] px-[clamp(16px,3vw,34px)] py-[12px] flex items-center justify-between gap-[12px] border-b border-[#292431] bg-[#0e0c13]">
      <Link href="/" aria-label="Stellar Studio home">
        <BrandLogo />
      </Link>
      <div className="relative flex flex-wrap items-center gap-2">
        {/* studio-network */}
        <span className="studio-network inline-flex items-center gap-[7px] border border-[#392e4d] rounded-[7px] text-[#d7c3ff] px-[9px] py-[7px] text-[12px] whitespace-nowrap">
          {/* studio-network span: dot */}
          <span className="w-[6px] h-[6px] bg-[#c69cff] rounded-full" />
          Stellar Testnet
        </span>
        {/* studio-button studio-wallet */}
        <button
          type="button"
          className="min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55"
          disabled={wallet.isConnecting}
          aria-expanded={wallet.walletAddress ? open : undefined}
          aria-haspopup={wallet.walletAddress ? undefined : "dialog"}
          onClick={() => {
            if (wallet.walletAddress) setOpen(!open);
            else void wallet.connect();
          }}
        >
          <Wallet size={15} />
          {wallet.isConnecting
            ? "Connecting…"
            : wallet.walletAddress
              ? `${wallet.walletAddress.slice(0, 5)}…${wallet.walletAddress.slice(-4)}`
              : "Connect wallet"}
        </button>
        {open && wallet.walletAddress && (
          /* studio-wallet-panel */
          <div className="absolute top-[calc(100%+8px)] right-0 w-[min(280px,85vw)] z-[2] p-[14px] border border-[#49395d] rounded-xl bg-[#17121e] shadow-[0_14px_30px_#0007]">
            <div className="mb-2 flex justify-between gap-4">
              <strong>{wallet.walletName}</strong>
              <button
                onClick={() => setOpen(false)}
                className="text-neutral-400"
                aria-label="Close wallet details"
              >
                ✕
              </button>
            </div>
            <p className="break-all font-mono text-xs text-neutral-300">
              {wallet.walletAddress}
            </p>
            <p className="mt-2 text-xs text-neutral-400">
              {wallet.onTestnet
                ? "Ready to sign for Testnet"
                : "Switch your wallet to Testnet to sign."}
            </p>
            <button
              className={`${btn} mt-3`}
              onClick={() => {
                setOpen(false);
                void wallet.disconnect();
              }}
            >
              Disconnect
            </button>
          </div>
        )}
        {wallet.error && (
          /* studio-wallet-panel used as error panel */
          <p
            className="absolute top-[calc(100%+8px)] right-0 w-[min(280px,85vw)] z-[2] p-[14px] border border-[#49395d] rounded-xl bg-[#17121e] shadow-[0_14px_30px_#0007] text-xs text-amber-300"
            role="alert"
          >
            {wallet.error}
          </p>
        )}
      </div>
    </header>
  );
}
