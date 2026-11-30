import type { ReactNode } from "react";
import { DashboardSky } from "@/components/dashboard/DashboardSky";
import "./dashboard-sky.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate h-screen overflow-hidden bg-[#09080c]">
      <DashboardSky />
      <div className="relative h-full overflow-hidden">{children}</div>
    </div>
  );
}
