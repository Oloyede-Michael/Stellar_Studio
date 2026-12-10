"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Mail, Lock, User, Sparkles, X, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const emptySubscribe = () => () => {};

function GithubIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isSignUp) {
        const { error } = await authClient.signUp.email({
          email,
          password,
          name: name.trim() || email.split("@")[0],
        });
        if (error) throw new Error(error.message || "Failed to create account");
      } else {
        const { error } = await authClient.signIn.email({
          email,
          password,
        });
        if (error) throw new Error(error.message || "Invalid credentials");
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleGithubSignIn() {
    setError(null);
    setLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "github",
        callbackURL: window.location.href,
      });
      if (res?.error) {
        setError(
          "GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env.local, or sign in with Email below."
        );
        setLoading(false);
      }
    } catch {
      setError(
        "GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env.local, or sign in with Email below."
      );
      setLoading(false);
    }
  }

  async function handleAnonymousSignIn() {
    setError(null);
    setLoading(true);
    try {
      const { error } = await authClient.signIn.anonymous();
      if (error && error.status !== 503) {
        throw new Error(error.message || "Failed to start guest session");
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Guest session failed");
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        className="studio-glass relative w-full max-w-md rounded-2xl border border-[#9de0dd]/30 p-6 shadow-[0_25px_60px_rgba(0,0,0,0.8)] bg-[#131f1f] cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4.5 right-4.5 p-1 rounded-md text-[#b7aebf] hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>

        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#9de0dd]/30 bg-[#1c3433] text-[#aaf1ee]">
              <Sparkles size={15} />
            </span>
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#edf9f9]">
              {isSignUp ? "Create Studio Account" : "Sign in to Chainwork Studio"}
            </h2>
          </div>
          <p className="text-xs text-[#bacbcb] leading-relaxed">
            Save your Soroban contracts, test runs, and workspaces across devices.
          </p>
        </div>

        {error && (
          <div
            className="mb-4 p-2.5 rounded-lg border border-[#85344d] bg-[#2a121e] text-xs text-[#ffd2df]"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="grid gap-3">
          {/* <button
            type="button"
            disabled={loading}
            onClick={handleGithubSignIn}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#3f5756] bg-[#182a29]/90 py-2.5 px-4 text-sm font-medium text-[#e8f5f4] transition-all hover:border-[#9de0dd]/60 hover:bg-[#213d3c] hover:shadow-[0_0_18px_rgba(157,224,221,0.18)] disabled:opacity-50 cursor-pointer"
          >
            <GithubIcon className="h-4 w-4" />
            Continue with GitHub
          </button> */}

          {/* <div className="relative flex items-center my-2">
            <div className="grow border-t border-[#2c403f]" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-[#8fa6a5]">
              or with email
            </span>
            <div className="grow border-t border-[#2c403f]" />
          </div> */}

          <form onSubmit={handleEmailAuth} className="grid gap-3">
            {isSignUp && (
              <div className="relative">
                <User
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8ea4a3]"
                />
                <Input
                  type="text"
                  placeholder="Full name or alias"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 h-10 text-sm bg-[#0f1b1a]/80 border-[#334b4a] focus:border-[#9de0dd]/60"
                />
              </div>
            )}

            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8ea4a3]"
              />
              <Input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 h-10 text-sm bg-[#0f1b1a]/80 border-[#334b4a] focus:border-[#9de0dd]/60"
              />
            </div>

            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8ea4a3]"
              />
              <Input
                type="password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 h-10 text-sm bg-[#0f1b1a]/80 border-[#334b4a] focus:border-[#9de0dd]/60"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              className="w-full h-10 text-sm font-medium mt-1"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {isSignUp ? "Create account" : "Sign in"}
            </Button>
          </form>

          <div className="flex items-center justify-between pt-2 text-xs text-[#adc3c2]">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
              }}
              className="text-[#bceeec] hover:underline cursor-pointer"
            >
              {isSignUp
                ? "Already have an account? Sign in"
                : "Need an account? Sign up"}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleAnonymousSignIn}
              className="text-[#93aaa9] hover:text-[#dbf2f1] hover:underline cursor-pointer"
            >
              Continue as guest
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
