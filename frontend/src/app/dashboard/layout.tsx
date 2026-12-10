import type { ReactNode } from "react";
import { DashboardSky } from "@/components/dashboard/DashboardSky";
import { ChainWalletProvider } from "@/context/ChainWalletContext";
import "./dashboard-sky.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate h-screen overflow-hidden bg-[#090b0b]">
      <DashboardSky />
      <div className="relative h-full overflow-hidden"><ChainWalletProvider>{children}</ChainWalletProvider></div>
    </div>
  );
}
