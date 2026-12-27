"use client";

import React from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type OrbState = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

interface AudioReactiveOrbProps {
  state: OrbState;
  amplitude?: number; // 0..1 from Web Audio AnalyserNode
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

const TICK_COUNT = 24;

/**
 * Monochrome audio-reactive JARVIS orb.
 * - idle: calm 4s breath ring
 * - listening / speaking: radial ticks & ring genuinely scale with live amplitude
 * - transcribing / thinking: smooth rotating orbit ring
 */
export function AudioReactiveOrb({
  state,
  amplitude = 0,
  size = "md",
  onClick,
  disabled = false,
  ariaLabel = "Speak to GRIT",
}: AudioReactiveOrbProps) {
  const dim = size === "sm" ? 56 : size === "lg" ? 96 : 80;
  const btnClass =
    size === "sm" ? "h-10 w-10" : size === "lg" ? "h-16 w-16" : "h-14 w-14";
  const center = dim / 2;
  const baseRadius = dim / 2 - (size === "sm" ? 7 : 10);
  const clampedAmp = Math.max(0, Math.min(1, amplitude));
  const isLive = state === "listening" || state === "speaking";
  const isBusy = state === "thinking" || state === "transcribing";
  const outerScale = isLive ? 1 + clampedAmp * 0.24 : 1;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: dim, height: dim }}
    >
      {/* Idle calm breath ring */}
      {state === "idle" ? (
        <>
          <span className="jarvis-orb-ring" aria-hidden="true" />
          <span className="jarvis-orb-ring jarvis-orb-ring-delay" aria-hidden="true" />
        </>
      ) : null}

      {/* Radial monochrome audio ticks */}
      <svg
        width={dim}
        height={dim}
        viewBox={`0 0 ${dim} ${dim}`}
        aria-hidden="true"
        className={cn(
          "absolute inset-0 pointer-events-none transition-transform duration-100",
          isBusy && "orb-thinking-spin"
        )}
        style={{
          transform: isLive ? `scale(${outerScale.toFixed(3)})` : undefined,
        }}
      >
        {Array.from({ length: TICK_COUNT }).map((_, i) => {
          const angle = (i / TICK_COUNT) * Math.PI * 2 - Math.PI / 2;
          const waveFactor = isLive
            ? 0.35 + clampedAmp * (0.65 + 0.55 * Math.sin(i * 1.9 + clampedAmp * 10))
            : isBusy
              ? (i % 6 < 3 ? 0.85 : 0.25)
              : 0.22;
          const tickLen = (size === "sm" ? 4 : 6) * Math.max(0.22, waveFactor);
          const r1 = baseRadius;
          const r2 = baseRadius + tickLen;
          const x1 = Number((center + Math.cos(angle) * r1).toFixed(2));
          const y1 = Number((center + Math.sin(angle) * r1).toFixed(2));
          const x2 = Number((center + Math.cos(angle) * r2).toFixed(2));
          const y2 = Number((center + Math.sin(angle) * r2).toFixed(2));
          const opacity = Number(
            (isLive ? 0.45 + clampedAmp * 0.55 : isBusy ? waveFactor : 0.22).toFixed(2)
          );

          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--text-1)"
              strokeWidth={size === "sm" ? 1.2 : 1.5}
              strokeLinecap="round"
              opacity={opacity}
            />
          );
        })}
      </svg>

      {/* Core interactive orb button */}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          "relative z-10 rounded-full border flex items-center justify-center transition-all duration-150 cursor-pointer disabled:opacity-60",
          btnClass,
          state === "listening"
            ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
            : state === "speaking"
              ? "bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--text-1)]"
              : "bg-[var(--surface-1)] text-[var(--text-1)] border-[var(--border-strong)] hover:border-[var(--text-1)] hover:scale-[1.03]"
        )}
        style={{
          transform: isLive ? `scale(${(1 + clampedAmp * 0.1).toFixed(3)})` : undefined,
        }}
      >
        {isLive ? (
          <Square className={size === "sm" ? "w-3.5 h-3.5 fill-current" : "w-4 h-4 fill-current"} />
        ) : (
          <Mic className={size === "sm" ? "w-4 h-4" : "w-5 h-5"} />
        )}
      </button>
    </div>
  );
}
