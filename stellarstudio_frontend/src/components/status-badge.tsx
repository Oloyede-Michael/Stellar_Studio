import React from "react";
import { AgreementStatus } from "@/types";

interface StatusBadgeProps {
  status: AgreementStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const getDotColor = (currentStatus: AgreementStatus) => {
    switch (currentStatus) {
      case "Settled":
        return "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.4)]";
      case "Locked":
      case "Pending":
        return "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.3)]";
      case "Draft":
      default:
        return "bg-neutral-400";
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs font-medium text-neutral-300 ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${getDotColor(status)}`} />
      <span>{status}</span>
    </span>
  );
}
