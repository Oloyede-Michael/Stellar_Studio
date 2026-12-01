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
      <div className="h-8.5 w-20 rounded-lg bg-[#21172f]/50 animate-pulse border border-[#3b3346]/40" />
    );
  }

  const user = session?.user;
  const isAnonymous = user?.isAnonymous;

  return (
    <>
      <div className="relative ">
        {user && !isAnonymous ? (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2 rounded-lg border border-[#49395d] bg-[#1a1325]/85 px-2.75 py-1.5 text-[13px] text-[#eee5f9] transition-all hover:border-[#b990ed]/60 hover:bg-[#251838] cursor-pointer"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name || "User"}
                  className="h-5 w-5 rounded-full object-cover border border-[#b990ed]/40"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2f1f47] text-[10px] font-semibold text-[#cdb2f8]">
                  {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"}
                </span>
              )}
              <span className="max-w-28 truncate font-medium">
                {user.name || user.email?.split("@")[0]}
              </span>
              <ChevronDown size={13} className="text-[#a595b8]" />
            </button>

            {menuOpen && (
              <div
                className="absolute top-[calc(100%+8px)] right-0 z-30 w-56 rounded-xl border border-[#49395d] bg-[#161022] p-2.5 shadow-[0_14px_30px_#0007] animate-in fade-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="border-b border-[#312541] px-2 pb-2 mb-1.5">
                  <p className="text-xs font-semibold text-[#f1e8fd] truncate">
                    {user.name || "Studio Developer"}
                  </p>
                  <p className="text-[11px] text-[#a798b7] truncate font-mono">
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
            className="flex items-center gap-1.75 text-xs font-medium hover:border-[#b990ed]/60"
          >
            {isAnonymous ? (
              <>
                <Sparkles size={13} className="text-[#c69cff]" />
                <span>Guest (Save)</span>
              </>
            ) : (
              <>
                <User size={13} className="text-[#c69cff]" />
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
