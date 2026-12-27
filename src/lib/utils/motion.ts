"use client";

import { useEffect, useRef, useState } from "react";

const SOUND_STORAGE_KEY = "grit:sound-enabled";

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
    window.dispatchEvent(new CustomEvent("grit:sound-changed", { detail: { enabled } }));
  } catch {
    // ignore storage restrictions
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smooth cubic-out number roll-up hook for instrument-style telemetry.
 */
export function useCountUp(target: number | null, durationMs = 680): number {
  const safeTarget = target !== null && Number.isFinite(target) ? target : 0;
  const [value, setValue] = useState<number>(safeTarget);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(safeTarget);
      prevRef.current = safeTarget;
      return;
    }

    const startVal = prevRef.current;
    const diff = safeTarget - startVal;
    if (Math.abs(diff) < 0.01) {
      setValue(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - (1 - t) ** 3;
      setValue(startVal + diff * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = safeTarget;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  return value;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedAudioCtx) sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Play a soft, minimal monochrome Web Audio UI micro-chime.
 * - "wake": soft low muted pulse when orb wakes
 * - "confirm": warm two-note harmonic chime when a log/test saves
 * - "subtle": feather-light tick on tab/toggle switch
 */
export function playMicroChime(kind: "wake" | "confirm" | "subtle"): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (freq: number, start: number, dur: number, peak: number, type: OscillatorType = "sine") => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  if (kind === "wake") {
    tone(290, now, 0.14, 0.035, "sine");
    tone(420, now + 0.04, 0.12, 0.022, "sine");
  } else if (kind === "confirm") {
    tone(523.25, now, 0.16, 0.04, "sine");
    tone(659.25, now + 0.08, 0.24, 0.036, "sine");
  } else {
    tone(620, now, 0.055, 0.015, "triangle");
  }
}

/**
 * Attach a Web Audio AnalyserNode to a MediaStream (mic) or HTMLAudioElement (TTS)
 * and report normalized voice amplitude [0..1] via callback on requestAnimationFrame.
 */
export function startAudioAmplitudeMeter(
  sourceInput: MediaStream | HTMLAudioElement,
  onAmplitude: (amp: number) => void
): () => void {
  const ctx = getAudioContext();
  if (!ctx) return () => undefined;

  // For HTMLAudioElement, only wire createMediaElementSource when AudioContext is actively running
  // so suspended browser autoplay policies can never silence TTS playback.
  if (!(sourceInput instanceof MediaStream) && ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
    return () => undefined;
  }

  let source: AudioNode | null = null;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  analyser.smoothingTimeConstant = 0.78;
  const data = new Uint8Array(analyser.frequencyBinCount);

  try {
    if (sourceInput instanceof MediaStream) {
      source = ctx.createMediaStreamSource(sourceInput);
      source.connect(analyser);
    } else {
      const elSource = ctx.createMediaElementSource(sourceInput);
      elSource.connect(analyser);
      analyser.connect(ctx.destination);
      source = elSource;
    }
  } catch {
    return () => undefined;
  }

  let rafId = 0;
  let stopped = false;

  const loop = () => {
    if (stopped) return;
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    const avg = sum / data.length;
    const normalized = Math.min(1, Math.max(0, avg / 110));
    onAmplitude(normalized);
    rafId = requestAnimationFrame(loop);
  };

  rafId = requestAnimationFrame(loop);

  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    onAmplitude(0);
    try {
      source?.disconnect();
      analyser.disconnect();
    } catch {
      // ignore disconnect errors on torn-down nodes
    }
  };
}
