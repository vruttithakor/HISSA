import React from "react";

export function HissaLogo({ size = 34, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="12" fill="#1F5E43" />
        <path
          d="M11 20C11 15.0294 15.0294 11 20 11C24.9706 11 29 15.0294 29 20C29 24.9706 24.9706 29 20 29"
          stroke="#A8E6CF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M20 15V25M15.5 20H24.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="13.5" cy="26.5" r="2.5" fill="#E5A93C" />
      </svg>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="font-display font-bold tracking-tight text-lg text-[var(--text)]">
            HISSA
          </span>
          <span className="text-[10px] font-medium text-[var(--text-muted)] tracking-wide">
            Money talks. Friendship stays.
          </span>
        </div>
      )}
    </div>
  );
}
