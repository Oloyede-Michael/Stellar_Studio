"use client";

import { useState } from "react";
import { User, LogOut, ChevronDown, Sparkles } from "lucide-react";
import { useSession, signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { AuthModal } from "@/components/auth/AuthModal";

export function AuthControl() {
  const { data: session, isPending } = useSession();
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  if (isPending) {
    return (
      <div className="h-8.5 w-20 rounded-lg bg-[#1a2c2b]/50 animate-pulse border border-[#364343]/40" />
    );
  }

  const user = session?.user;
  const isAnonymous = user?.isAnonymous;

  return (
    <>
      <div className="relative">
        {user && !isAnonymous ? (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2 rounded-lg border border-[#3e5857] bg-[#162222]/85 px-2.75 py-1.5 text-[13px] text-[#e8f6f6] transition-all hover:border-[#9de0dd]/60 hover:bg-[#1c3433] cursor-pointer"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name || "User"}
                  className="h-5 w-5 rounded-full object-cover border border-[#9de0dd]/40"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#254140] text-[10px] font-semibold text-[#bceeec]">
                  {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
                </span>
              )}
              <span className="max-w-28 truncate font-medium">
                {user.name || user.email?.split("@")[0]}
              </span>
              <ChevronDown size={13} className="text-[#9ab3b2]" />
            </button>

            {menuOpen && (
              <div
                className="absolute top-[calc(100%+8px)] right-0 z-30 w-56 rounded-xl border border-[#3e5857] bg-[#131f1f] p-2.5 shadow-[0_14px_30px_#0007] animate-in fade-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="border-b border-[#293d3c] px-2 pb-2 mb-1.5">
                  <p className="text-xs font-semibold text-[#ebfaf9] truncate">
                    {user.name || "Studio Developer"}
                  </p>
                  <p className="text-[11px] text-[#9cb3b2] truncate font-mono">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setMenuOpen(false);
                    await signOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#ffd2df] hover:bg-[#341825] transition-colors cursor-pointer"
                >
                  <LogOut size={13} />
                  Sign out
                </button>
              </div>
            )}
          </>
        ) : (
          <Button
            type="button"
            variant="default"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.75 text-xs font-medium hover:border-[#9de0dd]/60"
          >
            {isAnonymous ? (
              <>
                <Sparkles size={13} className="text-[#aaf1ee]" />
                <span>Guest (Save)</span>
              </>
            ) : (
              <>
                <User size={13} className="text-[#aaf1ee]" />
                <span>Sign in</span>
              </>
            )}
          </Button>
        )}
      </div>

      <AuthModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
