import React from "react";

interface BrandLogoProps {
  className?: string;
  size?: number;
}

export function BrandLogo({ className = "", size = 20 }: BrandLogoProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className="relative flex items-center justify-center rounded-md border border-white/[0.12] bg-[#0A0A0A]"
        style={{ width: size + 10, height: size + 10 }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
            fill="currentColor"
            className="text-white"
          />
          <circle cx="12" cy="12" r="1.5" fill="#000000" />
        </svg>
      </div>
      <span className="text-[14px] font-medium tracking-tight text-[#EDEDED]">
        Stellar Studio
      </span>
    </div>
  );
}
