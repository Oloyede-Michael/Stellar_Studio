"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Wallet, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useWallet } from "@/context/WalletContext";
import { Button } from "@/components/ui/button";
import { AuthControl } from "@/components/auth/AuthControl";

export function StudioHeader({
  menuOpen,
  onMenuToggle,
}: {
  menuOpen?: boolean;
  onMenuToggle?: () => void;
}) {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);

  return (
    <header className="backdrop-blur-3xl studio-topbar studio-glass relative z-20 shrink-0 min-h-16.5 px-[clamp(16px,3vw,34px)] py-3 flex items-center justify-between gap-3 border-b border-[#b990ed]/20">
      <div className="flex items-center gap-2.5 min-w-0">
        {onMenuToggle && (
          <Button
            type="button"
            size="sm"
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            onClick={onMenuToggle}
            className="hidden max-[720px]:inline-flex shrink-0 size-8.5 p-0"
          >
            {menuOpen ? <X size={17} /> : <Menu size={17} />}
          </Button>
        )}
        <Link href="/" aria-label="Stellar Studio home" className="min-w-0">
          <BrandLogo />
        </Link>
      </div>
      <div className="relative flex flex-wrap items-center gap-2">
        <span className="studio-network hidden min-[721px]:inline-flex items-center gap-1.75 border border-[#392e4d] rounded-[7px] text-[#d7c3ff] px-2.25 py-1.75 text-[12px] whitespace-nowrap">
          <span className="w-1.5 h-1.5 bg-[#c69cff] rounded-full" />
          Stellar Testnet
        </span>
        <Button
          type="button"
          variant="primary"
          className="max-[720px]:flex hidden"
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
        </Button>
        <div className="flex-wrap items-center gap-2 hidden min-[721px]:flex">
          <AuthControl />
          <Button
            type="button"
            variant="primary"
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
          </Button>
        </div>

        {open && wallet.walletAddress && (
          <div className="absolute top-[calc(100%+8px)] right-0 w-[min(280px,85vw)] z-2 p-3.5 border border-[#49395d] rounded-xl bg-[#17121e] shadow-[0_14px_30px_#0007]">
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
            <Button
              className="mt-3"
              onClick={() => {
                setOpen(false);
                void wallet.disconnect();
              }}
            >
              Disconnect
            </Button>
          </div>
        )}
        {wallet.error && (
          <p
            className="absolute top-[calc(100%+8px)] right-0 w-[min(280px,85vw)] z-2 p-3.5 border border-[#49395d] rounded-xl bg-[#17121e] shadow-[0_14px_30px_#0007] text-xs text-amber-300"
            role="alert"
          >
            {wallet.error}
          </p>
        )}
      </div>
    </header>
  );
}
