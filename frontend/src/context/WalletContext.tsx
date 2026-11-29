"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { readWallet } from "@/services/walletKit";

type Wallet = Awaited<ReturnType<typeof readWallet>>;
type Context = {
  walletAddress: string | null;
  walletName: string | null;
  onTestnet: boolean;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signTestnetTransaction: (xdr: string, address: string) => Promise<string>;
  signTestnetMessage: (message: string, address: string) => Promise<string>;
};
const WalletContext = createContext<Context | null>(null);

function walletError(failure: unknown, fallback: string) {
  return failure &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
    ? failure.message
    : fallback;
}

async function signWithWallet(
  kind: "transaction" | "message",
  input: string,
  address: string,
) {
  try {
    const kit = await import("@/services/walletKit");
    return await (kind === "transaction"
      ? kit.signTestnetTransaction(input, address)
      : kit.signTestnetMessage(input, address));
  } catch (failure) {
    throw new Error(walletError(failure, "The wallet could not sign."));
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [isConnecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changingWallet = useRef(false);
  const request = useRef(0);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (changingWallet.current) return;
      const id = ++request.current;
      let next: Wallet | null = null;
      try {
        const kit = await import("@/services/walletKit");
        next = await kit.readWallet();
      } catch {
        // There may be no saved connection, or the extension is unavailable.
      }
      if (active && id === request.current) setWallet(next);
    }
    void restore();
    window.addEventListener("focus", restore);
    return () => {
      active = false;
      window.removeEventListener("focus", restore);
    };
  }, []);

  const connect = useCallback(async () => {
    if (changingWallet.current) return;
    changingWallet.current = true;
    request.current += 1;
    setConnecting(true);
    setError(null);
    try {
      const kit = await import("@/services/walletKit");
      await kit.StellarWalletsKit.authModal();
      setWallet(await kit.readWallet());
    } catch (failure) {
      const message = walletError(
        failure,
        "The wallet could not be connected.",
      );
      if (message !== "The user closed the modal.") setError(message);
    } finally {
      changingWallet.current = false;
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    if (changingWallet.current) return;
    changingWallet.current = true;
    request.current += 1;
    setError(null);
    try {
      const { StellarWalletsKit } = await import("@/services/walletKit");
      await StellarWalletsKit.disconnect();
      setWallet(null);
    } catch (failure) {
      setError(walletError(failure, "The wallet could not be disconnected."));
    } finally {
      changingWallet.current = false;
    }
  }, []);

  return (
    <WalletContext.Provider
      value={{
        walletAddress: wallet?.address ?? null,
        walletName: wallet?.name ?? null,
        onTestnet: wallet?.onTestnet ?? false,
        isConnecting,
        error,
        connect,
        disconnect,
        signTestnetTransaction: (xdr, address) =>
          signWithWallet("transaction", xdr, address),
        signTestnetMessage: (message, address) =>
          signWithWallet("message", message, address),
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const wallet = useContext(WalletContext);
  if (!wallet) throw new Error("WalletProvider is missing.");
  return wallet;
}
