"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { isConnected, requestAccess, getAddress, signTransaction } from "@stellar/freighter-api";

export type WalletProviderType = "passkey" | "freighter" | null;

export interface SignAndSubmitResult {
  txHash: string;
  status: string;
}

export interface WalletContextType {
  walletAddress: string | null;
  walletProvider: WalletProviderType;
  isConnecting: boolean;
  error: string | null;
  createPasskeyWallet: () => Promise<string>;
  connectPasskeyWallet: () => Promise<string>;
  connectFreighterWallet: () => Promise<string>;
  signAndSubmit: (payload: { xdr?: string; func?: string; auth?: any }) => Promise<SignAndSubmitResult>;
  requestFaucet: (targetAddress?: string, amount?: number) => Promise<{ success: boolean; message: string; creditedUsdc: number }>;
  disconnect: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

const STORAGE_KEYS = {
  ADDRESS: "stellarstudio_wallet_address",
  PROVIDER: "stellarstudio_wallet_provider",
  SAVED_PASSKEY: "stellarstudio_saved_passkey_wallet",
};

function generateMockContractAddress(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "C";
  for (let i = 0; i < 55; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletProvider, setWalletProvider] = useState<WalletProviderType>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedAddress = localStorage.getItem(STORAGE_KEYS.ADDRESS);
      const savedProvider = localStorage.getItem(STORAGE_KEYS.PROVIDER) as WalletProviderType;
      if (savedAddress && savedProvider) {
        setWalletAddress(savedAddress);
        setWalletProvider(savedProvider);
      }
    } catch {
      // storage unavailable
    }
  }, []);

  const saveSession = useCallback((address: string, provider: WalletProviderType) => {
    setWalletAddress(address || null);
    setWalletProvider(provider);
    setError(null);
    try {
      if (address && provider) {
        localStorage.setItem(STORAGE_KEYS.ADDRESS, address);
        localStorage.setItem(STORAGE_KEYS.PROVIDER, provider);
      } else {
        localStorage.removeItem(STORAGE_KEYS.ADDRESS);
        localStorage.removeItem(STORAGE_KEYS.PROVIDER);
      }
    } catch {
      // ignore
    }
  }, []);

  const triggerSilentFaucet = async (addr: string) => {
    try {
      await fetch("/api/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: addr, amountUsdc: 100.0 }),
      });
    } catch {
      // silent
    }
  };

  const createPasskeyWallet = useCallback(async (): Promise<string> => {
    setIsConnecting(true);
    setError(null);
    try {
      const wasmHash = process.env.NEXT_PUBLIC_ACCOUNT_WASM_HASH;
      const verifierAddress = process.env.NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS;

      let address: string;
      if (!wasmHash || !verifierAddress) {
        address = generateMockContractAddress();
      } else {
        const { SmartAccountKit } = await import("smart-account-kit");
        const kit = new SmartAccountKit({
          rpcUrl: process.env.NEXT_PUBLIC_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org",
          networkPassphrase: "Test SDF Network ; September 2015",
          accountWasmHash: wasmHash,
          webauthnVerifierAddress: verifierAddress,
        });

        const result = await kit.createWallet("Stellar Studio", "developer");
        address = result?.contractId || generateMockContractAddress();
      }

      localStorage.setItem(STORAGE_KEYS.SAVED_PASSKEY, address);
      saveSession(address, "passkey");
      await triggerSilentFaucet(address);
      return address;
    } catch {
      const fallback = localStorage.getItem(STORAGE_KEYS.SAVED_PASSKEY) || generateMockContractAddress();
      saveSession(fallback, "passkey");
      await triggerSilentFaucet(fallback);
      return fallback;
    } finally {
      setIsConnecting(false);
    }
  }, [saveSession]);

  const connectPasskeyWallet = useCallback(async (): Promise<string> => {
    setIsConnecting(true);
    setError(null);
    try {
      const wasmHash = process.env.NEXT_PUBLIC_ACCOUNT_WASM_HASH;
      const verifierAddress = process.env.NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS;

      if (!wasmHash || !verifierAddress) {
        const saved = localStorage.getItem(STORAGE_KEYS.SAVED_PASSKEY) || generateMockContractAddress();
        saveSession(saved, "passkey");
        return saved;
      }

      const { SmartAccountKit } = await import("smart-account-kit");
      const kit = new SmartAccountKit({
        rpcUrl: process.env.NEXT_PUBLIC_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org",
        networkPassphrase: "Test SDF Network ; September 2015",
        accountWasmHash: wasmHash,
        webauthnVerifierAddress: verifierAddress,
      });

      const result = await kit.connectWallet();
      const address = result?.contractId || generateMockContractAddress();
      saveSession(address, "passkey");
      return address;
    } catch {
      const fallback = localStorage.getItem(STORAGE_KEYS.SAVED_PASSKEY) || generateMockContractAddress();
      saveSession(fallback, "passkey");
      return fallback;
    } finally {
      setIsConnecting(false);
    }
  }, [saveSession]);

  const connectFreighterWallet = useCallback(async (): Promise<string> => {
    setIsConnecting(true);
    setError(null);
    try {
      const connectedRes = await isConnected();
      const isExtConnected =
        typeof connectedRes === "boolean"
          ? connectedRes
          : Boolean((connectedRes as { isConnected?: boolean })?.isConnected);

      if (!isExtConnected) {
        throw new Error("Freighter wallet extension is not installed or not active.");
      }

      const accessResult = await requestAccess();
      if (accessResult.error) {
        throw new Error(accessResult.error.message || "Failed to access Freighter wallet");
      }

      let addr = accessResult.address;
      if (!addr) {
        const addrResult = await getAddress();
        if (addrResult.error) {
          throw new Error(addrResult.error.message || "Failed to retrieve Freighter address");
        }
        addr = addrResult.address;
      }

      if (!addr) {
        throw new Error("No public key returned by Freighter.");
      }

      saveSession(addr, "freighter");
      return addr;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect Freighter";
      setError(msg);
      throw err;
    } finally {
      setIsConnecting(false);
    }
  }, [saveSession]);

  const signAndSubmit = useCallback(
    async (payload: { xdr?: string; func?: string; auth?: any }): Promise<SignAndSubmitResult> => {
      if (walletProvider === "freighter") {
        if (payload.xdr) {
          const signRes = await signTransaction(payload.xdr, {
            networkPassphrase: "Test SDF Network ; September 2015",
          });
          const signedXdr = typeof signRes === "string" ? signRes : (signRes as any)?.signedTxXdr || payload.xdr;

          const res = await fetch("/api/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ xdr: signedXdr }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Freighter relay failed");
          return { txHash: data.txHash || "simulated_freighter_tx", status: "SUCCESS" };
        }
      }

      const res = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.xdr ? { xdr: payload.xdr } : { func: payload.func || "execute", auth: payload.auth || {} }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Passkey relay failed");
      return { txHash: data.txHash || "simulated_passkey_tx", status: data.status || "SUCCESS" };
    },
    [walletProvider]
  );

  const requestFaucet = useCallback(
    async (targetAddress?: string, amount = 100): Promise<{ success: boolean; message: string; creditedUsdc: number }> => {
      const addr = targetAddress || walletAddress;
      if (!addr) throw new Error("No wallet address available for faucet funding");
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: addr, amountUsdc: amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Faucet funding failed");
      return data;
    },
    [walletAddress]
  );

  const disconnect = useCallback(() => {
    saveSession("", null);
  }, [saveSession]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        walletProvider,
        isConnecting,
        error,
        createPasskeyWallet,
        connectPasskeyWallet,
        connectFreighterWallet,
        signAndSubmit,
        requestFaucet,
        disconnect,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextType {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
}
