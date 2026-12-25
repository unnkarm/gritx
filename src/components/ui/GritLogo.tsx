import React from "react";
import { cn } from "@/lib/utils/cn";

export function GritLogoMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const bg = inverted ? "#FFFFFF" : "#0A0A0A";
  const fg = inverted ? "#0A0A0A" : "#FFFFFF";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("w-7 h-7 shrink-0", className)}
    >
      <rect width="64" height="64" rx="16" fill={bg} />
      <path
        d="M44.26 20.96A16.5 16.5 0 1 0 48.5 32H34.5"
        stroke={fg}
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.5" cy="32" r="3" fill={fg} />
    </svg>
  );
}

export function GritWordmark({
  className,
  markClassName,
  inverted = false,
  lowercase = true,
}: {
  className?: string;
  markClassName?: string;
  inverted?: boolean;
  lowercase?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <GritLogoMark className={markClassName} inverted={inverted} />
      <span
        className={cn(
          "text-xl sm:text-2xl font-light tracking-[-0.03em] leading-none",
          inverted ? "text-white" : "text-[#0a0a0a]"
        )}
        style={{ fontFamily: "'Fraunces', Georgia, 'Times New Roman', serif" }}
      >
        {lowercase ? "grit" : "GRIT"}
      </span>
    </span>
  );
}
