"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { GritLogoMark, GritWordmark } from "@/components/ui/GritLogo";

const PILLARS = [
  {
    index: "01",
    title: "Speak in Your Language",
    description:
      "Log sleep, meals, workouts, mood, or daily check-ins naturally by voice in English or 10 Indian languages — no typing forms.",
  },
  {
    index: "02",
    title: "Your Health Memory",
    description:
      "Bring sleep, steps, heart rate, and blood tests from Apple Health, Garmin, Oura, WHOOP, or Android into one place you own.",
  },
  {
    index: "03",
    title: "2-Week Body Tests",
    description:
      "Test one small change — like skipping tea after 2 PM — while filtering out rough days so you get an honest answer.",
  },
  {
    index: "04",
    title: "What Works for You",
    description:
      "Build a simple personal playbook of habits proven on your own body, with spoken recaps in your native language.",
  },
  {
    index: "05",
    title: "Calm Daily Brief",
    description:
      "Open GRIT to one quiet 15-second brief about today's sleep, your active test, and what matters most — zero noise.",
  },
  {
    index: "06",
    title: "Share Safely",
    description:
      "Give a doctor, coach, or AI assistant a view-only summary in English or your language while your private journal stays locked.",
  },
];

const SHOWCASE_FAQS = [
  {
    q: "What makes GRIT different from a fitness tracker?",
    a: "Most trackers stop at charts or trap your history inside one watch. GRIT remembers everything in one place, speaks your language, tests what actually works on your body in simple 2-week runs, and lets you share a clean view-only summary with any doctor or AI.",
  },
  {
    q: "Do I need an Apple Watch, Oura, or WHOOP?",
    a: "No. GRIT works with just your voice, or you can import history from Apple Health, Garmin, Oura, WHOOP, Health Connect, and lab reports — and switch watches anytime without starting over.",
  },
  {
    q: "Who owns my data?",
    a: "You do. Your private journal stays locked by default, sharing is view-only and revocable in one tap, and downloading a full backup of your health memory is always free.",
  },
];

const PREVIEW_TABS = {
  overview: {
    label: "Daily Brief",
    metrics: [
      { label: "SLEEP", value: "7h 42m", note: "42m above baseline" },
      { label: "ACTIVE TEST", value: "Day 6 / 14", note: "No chai after 2 PM" },
      { label: "PROVEN", value: "−21 min", note: "Faster sleep onset" },
      { label: "PRIVACY", value: "Locked", note: "Journal stays private" },
    ],
    prompt: "Speak in Hindi, Tamil, Telugu, or English — GRIT handles the rest.",
  },
  intelligence: {
    label: "Playbook",
    metrics: [
      { label: "CAFFEINE CUTOFF", value: "94% sure", note: "Proven to help" },
      { label: "LATE DINNER", value: "Day 4", note: "Still learning" },
      { label: "LABS SAVED", value: "6 markers", note: "Vitamin D flagged low" },
      { label: "LISTEN", value: "10 langs", note: "Spoken weekly brief" },
    ],
    prompt: "Read what actually worked for my sleep this month.",
  },
  log: {
    label: "Share Safely",
    metrics: [
      { label: "DOCTOR BRIEF", value: "Bilingual", note: "EN + native script" },
      { label: "ACCESS", value: "View only", note: "Turn off anytime" },
      { label: "JOURNAL", value: "Excluded", note: "Locked by default" },
      { label: "COMPATIBLE", value: "Any AI", note: "Open read-only link" },
    ],
    prompt: "Make a Tamil summary of my sleep and lab results for my doctor.",
  },
} as const;

type PreviewKey = keyof typeof PREVIEW_TABS;

function ArrowUpRight({ className = "" }: { className?: string }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 13 13"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M3.25 9.75L9.75 3.25M9.75 3.25H4.5M9.75 3.25V8.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [previewTab, setPreviewTab] = useState<PreviewKey>("overview");
  const [parallax, setParallax] = useState(0);
  const showcaseRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const el = showcaseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = Math.max(-1, Math.min(1, (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh));
      setParallax(progress);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activePreview = PREVIEW_TABS[previewTab];

  return (
    <div
      className="landing-page min-h-screen bg-white text-[#0a0a0a] selection:bg-black selection:text-white"
      style={{ fontFamily: "'Literata', Georgia, 'Times New Roman', serif" }}
    >
      {/* Floating Top Navigation */}
      <header className="sticky top-0 z-40 pt-4 sm:pt-5 px-4 sm:px-6 pointer-events-none">
        <div
          className="landing-nav-enter pointer-events-auto max-w-6xl mx-auto rounded-2xl bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3 sm:py-3.5 ring-1 ring-gray-100/90"
          style={{ boxShadow: "0 4px 20px -8px rgba(0, 0, 0, 0.08)" }}
        >
          <div className="flex items-center justify-between gap-4">
            {/* Brand Wordmark */}
            <Link href="/" className="group inline-flex items-center">
              <GritWordmark markClassName="w-7 h-7 transition-transform duration-300 group-hover:scale-[1.04]" />
            </Link>

            {/* Center Links */}
            <nav
              className="hidden md:flex items-center gap-8 text-[0.9rem] font-medium text-[#4b5563]"
              style={{ fontFamily: "Inter, system-ui, -apple-system, sans-serif" }}
              aria-label="Primary"
            >
              <a href="#features" className="hover:text-[#111827] transition-colors">
                Domains
              </a>
              <a href="#showcase" className="hover:text-[#111827] transition-colors">
                Intelligence
              </a>
              <a href="#privacy" className="hover:text-[#111827] transition-colors">
                Privacy
              </a>
            </nav>

            {/* Right Actions */}
            <div
              className="hidden md:flex items-center gap-2.5"
              style={{ fontFamily: "Inter, system-ui, -apple-system, sans-serif" }}
            >
              <Link
                href="/login"
                className="h-9 px-4 inline-flex items-center justify-center rounded-xl border border-[#e5e7eb] text-[13.5px] font-medium tracking-tight text-[#4b5563] hover:border-[#9ca3af] hover:text-[#111827] active:scale-[0.97] transition-all duration-200"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-black text-white text-[14px] font-medium tracking-tight hover:bg-[#111827] active:scale-[0.97] transition-all duration-200"
              >
                <span>Open App</span>
                <ArrowUpRight className="-translate-y-[1px]" />
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#e5e7eb] text-[#111827]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {mobileMenuOpen ? (
            <div
              className="landing-mobile-menu md:hidden mt-4 pt-4 border-t border-gray-100 flex flex-col gap-3"
              style={{ fontFamily: "Inter, system-ui, -apple-system, sans-serif" }}
            >
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm text-[#4b5563] hover:text-[#111827] py-1"
              >
                Domains
              </a>
              <a
                href="#showcase"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm text-[#4b5563] hover:text-[#111827] py-1"
              >
                Intelligence
              </a>
              <a
                href="#privacy"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm text-[#4b5563] hover:text-[#111827] py-1"
              >
                Privacy
              </a>
              <div className="pt-2 flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex-1 h-10 inline-flex items-center justify-center rounded-xl border border-[#e5e7eb] text-sm font-medium text-[#111827]"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-black text-white text-sm font-medium"
                >
                  <span>Open App</span>
                  <ArrowUpRight />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {/* Hero Section */}
      <main>
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8 min-h-[calc(100vh-6rem)] flex items-center py-12 sm:py-16 lg:py-20">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Editorial Column */}
            <div className="landing-hero-copy lg:col-span-6 space-y-7">
              <div
                className="inline-flex items-center"
              >
                <GritLogoMark className="w-4 h-4 rounded-[4px]" />
              </div>

              <h1
                className="font-light text-[#0a0a0a] tracking-[-0.025em]"
                style={{
                  fontFamily: "'Fraunces', Georgia, 'Times New Roman', serif",
                  fontSize: "clamp(3.35rem, 7vw, 5.7rem)",
                  lineHeight: 1.02,
                  fontVariationSettings: '"opsz" 144, "SOFT" 50',
                }}
              >
                <span className="block">Health advice,</span>
                <span
                  className="block italic text-[#1a1a1a] mt-1"
                  style={{ fontVariationSettings: '"opsz" 144, "SOFT" 100' }}
                >
                  proven on you.
                </span>
              </h1>

              <p
                className="max-w-lg text-[#374151]"
                style={{
                  fontSize: "clamp(1.125rem, 1.5vw, 1.25rem)",
                  lineHeight: 1.6,
                  letterSpacing: "-0.003em",
                }}
              >
                GRIT is a calm health assistant that speaks your language, brings every watch and
                lab report together, runs simple 2-week tests on your habits, and remembers{" "}
                <strong className="font-semibold text-[#0a0a0a]">what actually works for you.</strong>
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-6">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-2.5 rounded-xl bg-black px-8 py-4 text-white hover:bg-[#111827] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300"
                  style={{
                    fontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
                    fontSize: "0.93rem",
                    fontWeight: 500,
                    letterSpacing: "0.01em",
                    boxShadow: "0 8px 30px rgba(0, 0, 0, 0.2)",
                  }}
                >
                  <span>Start your private space</span>
                  <ArrowUpRight className="-translate-y-[1px]" />
                </Link>

                <a
                  href="#showcase"
                  className="pb-1 border-b border-[#d1d5db] text-[#6b7280] hover:text-[#111827] hover:border-[#111827] transition-colors"
                  style={{
                    fontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
                    fontSize: "0.86rem",
                  }}
                >
                  See how it works
                </a>
              </div>

              {/* Subtle Anchor Index Strip */}
              <div
                className="pt-6 border-t border-gray-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace" }}
              >
                <span>01 Voice</span>
                <span>02 Memory</span>
                <span>03 2-Week Tests</span>
                <span>04 Playbook</span>
                <span>05 Share Safely</span>
              </div>
            </div>

            {/* Animated conversation preview */}
            <div className="landing-hero-visual lg:col-span-6 relative flex justify-center lg:justify-end">
              <div
                className="landing-hero-card w-full max-w-[460px] rounded-[28px] bg-[#f8f8f6] border border-black/[0.06] p-5 sm:p-7"
                style={{
                  boxShadow:
                    "0 24px 70px rgba(0, 0, 0, 0.08), 0 6px 20px rgba(0, 0, 0, 0.04)",
                }}
              >
                <div className="mb-3 font-mono-ui text-[10px] uppercase tracking-[0.12em] text-[#6b7280]">
                  Illustrative conversation · Sample data
                </div>
                <div className="flex items-center justify-between border-b border-black/[0.08] pb-4">
                  <div className="flex items-center gap-3">
                    <GritLogoMark className="w-9 h-9 rounded-xl" />
                    <div>
                      <div className="text-base font-medium text-[#111827]">GRIT Assistant</div>
                      <div className="text-sm text-[#6b7280]">Calm voice · 10 Indian languages</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm text-[#4b5563]">
                    <span className="landing-status-pulse h-2 w-2 rounded-full bg-[#57956a]" />
                    Listening
                  </span>
                </div>

                <div className="space-y-5 pt-5">
                  <div className="landing-chat-message landing-chat-user ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-black px-4 py-3.5 text-base leading-relaxed text-white">
                    Had chai at 5 PM and work ran late. How&apos;s my caffeine test going?
                  </div>

                  <div className="landing-chat-typing inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 text-sm text-[#6b7280]">
                    <span>Checking your memory</span>
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="landing-chat-dot h-1.5 w-1.5 rounded-full bg-[#6b7280]" />
                      <span className="landing-chat-dot h-1.5 w-1.5 rounded-full bg-[#6b7280]" />
                      <span className="landing-chat-dot h-1.5 w-1.5 rounded-full bg-[#6b7280]" />
                    </span>
                  </div>

                  <div className="landing-chat-message landing-chat-reply max-w-[92%] rounded-2xl rounded-bl-md bg-white px-4 py-4 text-base leading-relaxed text-[#1f2937]">
                    <p>
                      Day 6 saved — I flagged <strong className="font-semibold text-black">late tea</strong> for today.
                      On clean days you fall asleep <strong className="font-semibold text-black">21 min faster</strong>.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-sm text-[#4b5563]">
                      <span className="rounded-lg bg-[#f3f3f1] px-2.5 py-1.5">Body test · updated</span>
                      <span className="rounded-lg bg-[#f3f3f1] px-2.5 py-1.5">Journal · locked</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white px-4 py-3.5 text-base text-[#8a8a8a]">
                  <span className="flex-1">Speak or ask about your body...</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black text-white" aria-hidden="true">
                    <ArrowUpRight />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Animated 3-Card Story Stage (Matching Hero Phone Aesthetic) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Animated Voice Waveform */}
            <div
              className="landing-stage-card rounded-[24px] bg-[#f8f8f6] border border-black/[0.06] p-6 space-y-4"
              style={{ boxShadow: "0 16px 44px rgba(0, 0, 0, 0.06)" }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[10px] uppercase tracking-[0.12em] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  01 · Just Speak
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4b5563]">
                  <span className="landing-status-pulse h-1.5 w-1.5 rounded-full bg-[#57956a]" />
                  10 langs
                </span>
              </div>
              <h3
                className="text-2xl font-light text-[#0a0a0a] tracking-[-0.015em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                No forms. Just talk.
              </h3>
              <div className="h-16 rounded-2xl bg-white border border-black/[0.05] px-5 flex items-center justify-center gap-1.5">
                {[22, 38, 48, 34, 52, 30, 20].map((h, idx) => (
                  <span
                    key={idx}
                    className="landing-wave-bar w-1.5 rounded-full bg-black"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
              <div
                className="flex flex-wrap gap-1.5 text-[11px] text-[#4b5563]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                <span className="rounded-md bg-white px-2 py-1 border border-black/[0.05]">हिन्दी</span>
                <span className="rounded-md bg-white px-2 py-1 border border-black/[0.05]">தமிழ்</span>
                <span className="rounded-md bg-white px-2 py-1 border border-black/[0.05]">తెలుగు</span>
                <span className="rounded-md bg-white px-2 py-1 border border-black/[0.05]">বাংলা</span>
              </div>
            </div>

            {/* Card 2: Animated 2-Week Body Test */}
            <div
              className="landing-stage-card rounded-[24px] bg-[#f8f8f6] border border-black/[0.06] p-6 space-y-4"
              style={{ boxShadow: "0 16px 44px rgba(0, 0, 0, 0.06)" }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[10px] uppercase tracking-[0.12em] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  02 · 2-Week Body Test
                </span>
                <span
                  className="text-[11px] font-medium text-[#111827]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  94% sure
                </span>
              </div>
              <h3
                className="text-2xl font-light text-[#0a0a0a] tracking-[-0.015em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Proof, not guesswork.
              </h3>
              <div className="rounded-2xl bg-white border border-black/[0.05] p-4 space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[#111827]">No tea after 2 PM</span>
                  <span
                    className="text-xs text-[#4b5563]"
                    style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                  >
                    −21 min sleep onset
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-[#f0f0ec] overflow-hidden">
                  <div className="landing-bar-grow h-full w-[78%] rounded-full bg-black" />
                </div>
                <div
                  className="flex justify-between text-[10px] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  <span>Day 1</span>
                  <span>Proven on you · 14 days</span>
                </div>
              </div>
              <p className="text-xs text-[#6b7280] leading-relaxed">
                Filters out travel, late dinners, and stressful days before calling a result.
              </p>
            </div>

            {/* Card 3: Animated Share Safely */}
            <div
              className="landing-stage-card rounded-[24px] bg-[#f8f8f6] border border-black/[0.06] p-6 space-y-4"
              style={{ boxShadow: "0 16px 44px rgba(0, 0, 0, 0.06)" }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[10px] uppercase tracking-[0.12em] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  03 · Share Safely
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4b5563]">
                  <span className="landing-status-pulse h-1.5 w-1.5 rounded-full bg-black" />
                  View only
                </span>
              </div>
              <h3
                className="text-2xl font-light text-[#0a0a0a] tracking-[-0.015em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Your memory, your rules.
              </h3>
              <div className="rounded-2xl bg-white border border-black/[0.05] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#111827]">Proven habits &amp; sleep</span>
                  <span
                    className="rounded-md bg-[#f3f3f1] px-2 py-0.5 text-[10px] text-[#111827]"
                    style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                  >
                    Shared
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-black/[0.05] pt-2">
                  <span className="text-[#6b7280]">Private journal notes</span>
                  <span
                    className="rounded-md bg-black px-2 py-0.5 text-[10px] text-white"
                    style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                  >
                    Locked
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#6b7280] leading-relaxed">
                Send a clean bilingual brief to any doctor or AI assistant — turn it off in one tap.
              </p>
            </div>
          </div>
        </section>

        {/* Centered Showcase Stage with Floating Parallax Cards */}
        <section
          id="showcase"
          ref={showcaseRef}
          className="relative bg-gradient-to-b from-white via-[#f8fafc] to-white pt-16 pb-28 sm:pt-24 sm:pb-40 overflow-x-clip"
        >
          <div className="relative max-w-5xl mx-auto px-4 sm:px-8">
            {/* Floating Card 1: Top Left */}
            <div
              className="hidden lg:block absolute -left-14 top-6 z-20 w-[215px] rounded-2xl bg-white p-4 border border-black/[0.04] transition-transform duration-300 ease-out"
              style={{
                transform: `translateY(${parallax * -26}px)`,
                boxShadow:
                  "0 2px 8px rgba(0,0,0,0.06), 0 10px 28px rgba(0,0,0,0.09), 0 32px 56px rgba(0,0,0,0.10)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.1em] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                Sleep Rhythm
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span
                  className="text-xl font-light text-[#0a0a0a]"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  7h 42m
                </span>
                <span
                  className="text-[11px] text-[#4b5563]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  Q 8/10
                </span>
              </div>
              <div className="mt-3 flex items-end gap-1.5 h-10">
                {[58, 72, 65, 84, 78, 92, 86].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-sm ${i === 5 ? "bg-black" : "bg-neutral-200"}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>

            {/* Floating Card 2: Top Right */}
            <div
              className="hidden lg:block absolute -right-12 top-10 z-20 w-[210px] rounded-2xl bg-white p-4 border border-black/[0.04] transition-transform duration-300 ease-out"
              style={{
                transform: `translateY(${parallax * 24}px)`,
                boxShadow:
                  "0 2px 8px rgba(0,0,0,0.06), 0 10px 28px rgba(0,0,0,0.09), 0 32px 56px rgba(0,0,0,0.10)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.1em] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                Photo Estimate
              </div>
              <div className="mt-2 text-xs text-[#111827] font-medium">Eggs &amp; sourdough</div>
              <div
                className="mt-1 text-[11px] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                456 kcal · 27g protein
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                  <div className="h-full w-3/4 bg-black rounded-full" />
                </div>
                <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                  <div className="h-full w-1/2 bg-neutral-400 rounded-full" />
                </div>
              </div>
            </div>

            {/* Floating Card 3: Bottom Left */}
            <div
              className="hidden lg:block absolute -left-12 bottom-10 z-20 w-[220px] rounded-2xl bg-white p-4 border border-black/[0.04] transition-transform duration-300 ease-out"
              style={{
                transform: `translateY(${parallax * 20}px)`,
                boxShadow:
                  "0 2px 8px rgba(0,0,0,0.06), 0 10px 28px rgba(0,0,0,0.09), 0 32px 56px rgba(0,0,0,0.10)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.1em] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                Correlation
              </div>
              <div className="mt-1.5 text-xs text-[#111827]">Sleep duration × Energy</div>
              <div
                className="mt-2 flex items-center justify-between text-[11px]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                <span className="text-black font-medium">r = 0.72</span>
                <span className="text-[#6b7280]">n = 14 days</span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                {[10, 18, 22, 28, 34, 40].map((v, i) => (
                  <span
                    key={i}
                    className="h-2 w-2 rounded-full bg-black"
                    style={{
                      opacity: 0.28 + i * 0.14,
                      transform: `translateY(${(40 - v) * 0.25}px)`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Floating Card 4: Bottom Right */}
            <div
              className="hidden lg:block absolute -right-12 bottom-6 z-20 w-[210px] rounded-2xl bg-white p-4 border border-black/[0.04] transition-transform duration-300 ease-out"
              style={{
                transform: `translateY(${parallax * -22}px)`,
                boxShadow:
                  "0 2px 8px rgba(0,0,0,0.06), 0 10px 28px rgba(0,0,0,0.09), 0 32px 56px rgba(0,0,0,0.10)",
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.1em] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                Daily Habits
              </div>
              <div
                className="mt-1.5 text-xs text-[#111827]"
                style={{ fontFamily: "'Literata', Georgia, serif" }}
              >
                Morning sunlight · 15m
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                {[true, true, true, false, true, true, true].map((done, i) => (
                  <span
                    key={i}
                    className={`h-5 w-5 rounded-[4px] border ${
                      done ? "bg-black border-black" : "bg-neutral-100 border-neutral-200"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Main Centered Product Frame */}
            <div
              className="relative z-10 rounded-[28px] bg-[#f4f4f2] border border-black/[0.06] overflow-hidden"
              style={{
                boxShadow:
                  "0 30px 80px rgba(0, 0, 0, 0.12), 0 8px 24px rgba(0, 0, 0, 0.08)",
              }}
            >
              {/* Frame Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 sm:px-10 py-5 border-b border-black/[0.06] bg-white/70">
                <div className="flex items-center gap-2">
                  <GritLogoMark className="w-5 h-5" />
                  <span
                    className="text-sm font-medium text-[#0a0a0a]"
                    style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                  >
                    GRIT OS
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 rounded-xl bg-black/[0.04] p-1"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  {(Object.keys(PREVIEW_TABS) as PreviewKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreviewTab(key)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] transition-colors cursor-pointer ${
                        previewTab === key
                          ? "bg-black text-white"
                          : "text-[#4b5563] hover:text-[#111827]"
                      }`}
                    >
                      {PREVIEW_TABS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Frame Body */}
              <div className="px-6 sm:px-12 py-12 sm:py-16 text-center bg-gradient-to-b from-[#fafaf9] to-[#efefe9]">
                <div
                  className="text-[11px] uppercase tracking-[0.16em] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  Interactive Preview · Sample Data
                </div>
                <h2
                  className="mt-3 text-3xl sm:text-5xl font-light tracking-[-0.025em] text-[#0a0a0a]"
                  style={{ fontFamily: "'Fraunces', Georgia, 'Times New Roman', serif" }}
                >
                  Introducing <span className="italic">GRIT</span>
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#4b5563]">
                  Your calm health assistant, grounded in what actually works for you.
                </p>

                {/* Metrics Strip */}
                <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left max-w-3xl mx-auto">
                  {activePreview.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="preview-metric-card rounded-xl bg-white border border-black/[0.06] px-4 py-3.5"
                    >
                      <div
                        className="text-[10px] uppercase tracking-[0.08em] text-[#6b7280]"
                        style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                      >
                        {m.label}
                      </div>
                      <div
                        className="mt-1.5 text-lg font-medium text-[#0a0a0a]"
                        style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                      >
                        {m.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#6b7280]">{m.note}</div>
                    </div>
                  ))}
                </div>

                {/* Dark Prompt Surface */}
                <div className="mt-7 max-w-2xl mx-auto rounded-2xl bg-[#111111] text-left px-5 py-4 flex items-center justify-between gap-4 shadow-[0_14px_34px_rgba(0,0,0,0.18)]">
                  <span
                    className="text-xs sm:text-sm text-neutral-300 truncate"
                    style={{ fontFamily: "'Literata', Georgia, serif" }}
                  >
                    {activePreview.prompt}
                  </span>
                  <Link
                    href="/login?mode=signup"
                    aria-label="Open GRIT to try this"
                    className="shrink-0 h-8 w-8 rounded-full bg-white text-black inline-flex items-center justify-center hover:opacity-90 transition-opacity"
                  >
                    <ArrowUpRight />
                  </Link>
                </div>

                {/* Quiet Accordion FAQ Rows */}
                <div className="mt-7 max-w-2xl mx-auto space-y-2.5 text-left">
                  {SHOWCASE_FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div
                        key={item.q}
                        className="rounded-xl bg-white/80 border border-black/[0.06] px-4 sm:px-5 py-3.5 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-3 text-sm text-[#111827] font-medium">
                            <span
                              className="text-[11px] text-[#6b7280]"
                              style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                            >
                              Q.
                            </span>
                            <span>{item.q}</span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#6b7280] shrink-0 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isOpen ? (
                          <p className="landing-faq-answer mt-2.5 pl-7 text-xs sm:text-sm text-[#4b5563] leading-relaxed">
                            {item.a}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Six Domains Editorial Grid */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 sm:py-28 border-t border-gray-100">
          <div className="max-w-2xl">
            <div
              className="text-[11px] uppercase tracking-[0.14em] text-[#6b7280]"
              style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
            >
              Core Architecture
            </div>
            <h2
              className="mt-3 text-3xl sm:text-5xl font-light tracking-[-0.025em] text-[#0a0a0a]"
              style={{ fontFamily: "'Fraunces', Georgia, 'Times New Roman', serif" }}
            >
              Six domains. <span className="italic">Zero clutter.</span>
            </h2>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
            {PILLARS.map((pillar) => (
              <div key={pillar.index} className="landing-domain-card border-t border-gray-200 pt-6">
                <div
                  className="text-[11px] text-[#6b7280]"
                  style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
                >
                  {pillar.index}
                </div>
                <h3
                  className="mt-2 text-2xl font-light text-[#0a0a0a] tracking-[-0.015em]"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-sm text-[#4b5563] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy Statement Section */}
        <section id="privacy" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 sm:py-24 border-t border-gray-100">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
            <div className="max-w-2xl">
              <div
                className="text-[11px] uppercase tracking-[0.14em] text-[#6b7280]"
                style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
              >
                Privacy by Design
              </div>
              <h2
                className="mt-3 text-3xl sm:text-4xl font-light tracking-[-0.025em] text-[#0a0a0a]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Your logs stay <span className="italic">strictly yours.</span>
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#4b5563] leading-relaxed">
                No public profiles, social feeds, or ad trackers. Correlations require at least
                five paired observations and never present association as causation. GRIT is a
                tracking tool, not medical advice.
              </p>
            </div>
            <Link
              href="/login?mode=signup"
              className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-black px-7 py-3.5 text-white hover:bg-[#111827] hover:-translate-y-0.5 transition-all duration-300"
              style={{
                fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
                fontSize: "0.88rem",
                boxShadow: "0 8px 30px rgba(0, 0, 0, 0.16)",
              }}
            >
              <span>Create private space</span>
              <ArrowUpRight />
            </Link>
          </div>
        </section>
      </main>

      {/* Full-Bleed Pitch-Black Footer */}
      <footer className="bg-black text-white px-6 py-14 sm:py-16">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12">
            <div className="col-span-2 md:col-span-1">
              <GritWordmark inverted lowercase={false} markClassName="w-7 h-7" />
              <p className="mt-3 text-sm text-[#d6d6d6] leading-relaxed max-w-xs">
                Your calm health assistant — speaks your language, remembers your body, respects your privacy.
              </p>
            </div>

            <div>
              <h4
                className="text-lg font-normal text-[#ababab] tracking-[-0.01em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Pages
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-[#d6d6d6]">
                <li>
                  <a href="#features" className="hover:text-white transition-colors">
                    Domains
                  </a>
                </li>
                <li>
                  <a href="#showcase" className="hover:text-white transition-colors">
                    Intelligence
                  </a>
                </li>
                <li>
                  <a href="#privacy" className="hover:text-white transition-colors">
                    Privacy
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4
                className="text-lg font-normal text-[#ababab] tracking-[-0.01em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Workspace
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-[#d6d6d6]">
                <li>
                  <Link href="/login" className="hover:text-white transition-colors">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login?mode=signup"
                    className="inline-flex items-center gap-1 hover:text-white transition-colors"
                  >
                    <span>Open App</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4
                className="text-lg font-normal text-[#ababab] tracking-[-0.01em]"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                Platform
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-[#d6d6d6]">
                <li>Supabase &amp; Local Postgres</li>
                <li>Optional Gemini AI</li>
                <li>Installable PWA</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#334155] text-center">
            <p
              className="text-xs text-[#64748b] tracking-[0.08em]"
              style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
            >
              © 2026 GRIT.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
