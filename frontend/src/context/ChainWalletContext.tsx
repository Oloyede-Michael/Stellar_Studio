"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { EIP1193Provider } from "viem";
import type { DAppKit } from "@mysten/dapp-kit-core";

type ConnectedWallet = { address: string; name: string; disconnect: () => void | Promise<void> } & (
  | { chain: "evm"; provider: EIP1193Provider }
  | { chain: "sui"; kit: DAppKit<["testnet"]> }
  | { chain: "solana"; onDevnet: boolean; signTransactions?: (transactions: Uint8Array[]) => Promise<readonly Uint8Array[]> }
);

const Context = createContext<{
  wallet: ConnectedWallet | null;
  setWallet: (wallet: ConnectedWallet | null) => void;
} | null>(null);

export function ChainWalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  return <Context.Provider value={{ wallet, setWallet }}>{children}</Context.Provider>;
}

export function useChainWallet() {
  const context = useContext(Context);
  if (!context) throw new Error("The dashboard wallet provider is missing.");
  return context;
}
