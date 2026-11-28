"use client";

import { useState } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useWallet } from "@/context/WalletContext";

export function StudioHeader() {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);

  return (
    <header className="studio-topbar">
      <Link href="/" aria-label="Stellar Studio home"><BrandLogo /></Link>
      <div className="relative flex flex-wrap items-center gap-2">
        <span className="studio-network"><span /> Stellar Testnet</span>
        <button type="button" className="studio-button studio-wallet" disabled={wallet.isConnecting}
          aria-expanded={wallet.walletAddress ? open : undefined} aria-haspopup={wallet.walletAddress ? undefined : "dialog"}
          onClick={() => { if (wallet.walletAddress) setOpen(!open); else void wallet.connect(); }}>
          <Wallet size={15} />
          {wallet.isConnecting ? "Connecting…" : wallet.walletAddress
            ? `${wallet.walletAddress.slice(0, 5)}…${wallet.walletAddress.slice(-4)}` : "Connect wallet"}
        </button>
        {open && wallet.walletAddress && <div className="studio-wallet-panel">
          <div className="mb-2 flex justify-between gap-4"><strong>{wallet.walletName}</strong>
            <button onClick={() => setOpen(false)} className="text-neutral-400" aria-label="Close wallet details">✕</button>
          </div>
          <p className="break-all font-mono text-xs text-neutral-300">{wallet.walletAddress}</p>
          <p className="mt-2 text-xs text-neutral-400">{wallet.onTestnet ? "Ready to sign for Testnet" : "Switch your wallet to Testnet to sign."}</p>
          <button className="studio-button mt-3" onClick={() => { setOpen(false); void wallet.disconnect(); }}>Disconnect</button>
        </div>}
        {wallet.error && <p className="studio-wallet-panel text-xs text-amber-300" role="alert">{wallet.error}</p>}
      </div>
    </header>
  );
}
