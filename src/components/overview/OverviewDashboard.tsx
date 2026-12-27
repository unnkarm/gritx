"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  Mic,
  Volume2,
  Square,
  Lock,
  ArrowRight,
  Bell,
  BellOff,
} from "lucide-react";
import { useGrit } from "@/components/layout/GritContext";
import { AudioReactiveOrb } from "@/components/ui/AudioReactiveOrb";
import {
  isSoundEnabled,
  playMicroChime,
  setSoundEnabled,
  startAudioAmplitudeMeter,
  useCountUp,
} from "@/lib/utils/motion";
import { cn } from "@/lib/utils/cn";
import {
  Button,
  EmptyState,
  ProgressBar,
  Surface,
} from "@/components/ui/primitives";
import {
  addDaysToDateKey,
  formatDurationMinutes,
  formatNumber,
  getDateKeyInTimezone,
} from "@/lib/utils/dates";
import { formatFluidVolume } from "@/lib/utils/units";
import type { Habit, TimelineEvent } from "@/types/grit";

interface OverviewData {
  dateKey: string;
  greeting: string;
  formattedDate: string;
  timezone: string;
  unitSystem: "metric" | "imperial";
  goals: {
    calories_target: number | null;
    protein_g_target: number | null;
    water_ml_target: number | null;
    sleep_minutes_target: number | null;
    steps_target: number | null;
    exercise_minutes_target: number | null;
  };
  metrics: {
    sleepDurationMinutes: number | null;
    sleepQuality: number | null;
    caloriesConsumed: number | null;
    proteinConsumedG: number | null;
    carbsConsumedG: number | null;
    fatConsumedG: number | null;
    waterIntakeMl: number | null;
    steps: number | null;
    exerciseMinutes: number | null;
    moodLabel: string | null;
    moodIntensity: number | null;
    energyLevel: number | null;
    stressLevel: number | null;
    readiness: number | null;
  };
  habitsSummary: {
    completed: number;
    total: number;
    habits: Array<
      Habit & {
        stats: {
          completedToday: boolean;
          currentStreak: number;
        };
      }
    >;
  };
  timeline: TimelineEvent[];
}

export interface PlaybookSummary {
  activeCount: number;
  provenCount: number;
  labCount: number;
  sarvamConfigured: boolean;
  activeTrial: {
    title: string;
    daysLogged: number;
    targetDays: number;
    likelihoodHelpsPct: number;
  } | null;
  provenTrial: {
    title: string;
    deltaText: string;
    likelihoodHelpsPct: number;
  } | null;
}

export function OverviewDashboard({
  initialData,
  playbookSummary,
}: {
  initialData: OverviewData;
  playbookSummary?: PlaybookSummary;
}) {
  const { setQuickAddOpen, preferences, profile } = useGrit();
  const [data, setData] = useState<OverviewData>(initialData);
  const [selectedDate, setSelectedDate] = useState<string>(initialData.dateKey);
  const [loading, setLoading] = useState(false);
  const [showFullDay, setShowFullDay] = useState(false);
  const [speakingBrief, setSpeakingBrief] = useState(false);
  const [briefAmplitude, setBriefAmplitude] = useState(0);
  const [beamPulse, setBeamPulse] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const briefAudioRef = useRef<HTMLAudioElement | null>(null);
  const briefUrlRef = useRef<string | null>(null);
  const briefMeterStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    const onSoundChange = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") setSoundOn(detail.enabled);
    };
    window.addEventListener("grit:sound-changed", onSoundChange);
    return () => window.removeEventListener("grit:sound-changed", onSoundChange);
  }, []);

  useEffect(() => {
    const onBeam = () => {
      setBeamPulse(false);
      requestAnimationFrame(() => setBeamPulse(true));
      const t = window.setTimeout(() => setBeamPulse(false), 1350);
      return () => window.clearTimeout(t);
    };
    window.addEventListener("grit:beam-update", onBeam);
    return () => window.removeEventListener("grit:beam-update", onBeam);
  }, []);

  const stopBrief = () => {
    if (briefMeterStopRef.current) {
      briefMeterStopRef.current();
      briefMeterStopRef.current = null;
    }
    setBriefAmplitude(0);
    if (briefAudioRef.current) {
      briefAudioRef.current.pause();
      briefAudioRef.current.src = "";
      briefAudioRef.current = null;
    }
    if (briefUrlRef.current) {
      URL.revokeObjectURL(briefUrlRef.current);
      briefUrlRef.current = null;
    }
    setSpeakingBrief(false);
  };

  useEffect(() => () => stopBrief(), []);

  const openVoiceWith = (prompt?: string) => {
    playMicroChime("wake");
    window.dispatchEvent(new CustomEvent("grit:open-voice", { detail: { prompt } }));
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playMicroChime("subtle");
  };

  const animatedLabCount = useCountUp(playbookSummary?.labCount ?? 0, 720);
  const animatedDaysLogged = useCountUp(playbookSummary?.activeTrial?.daysLogged ?? 0, 680);
  const animatedCertainty = useCountUp(playbookSummary?.provenTrial?.likelihoodHelpsPct ?? 0, 760);

  const loadDate = useCallback(async (dateKey: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/overview?date=${encodeURIComponent(dateKey)}`);
      if (res.ok) {
        const json = (await res.json()) as OverviewData;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => loadDate(selectedDate);
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [loadDate, selectedDate]);

  const changeDate = (delta: number) => {
    const next = addDaysToDateKey(selectedDate, delta);
    setSelectedDate(next);
    loadDate(next);
  };

  const toggleHabit = async (habitId: string, currentlyCompleted: boolean) => {
    await fetch("/api/habits/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        habit_id: habitId,
        completed_date: selectedDate,
        status: currentlyCompleted ? "clear" : "completed",
      }),
    });
    await loadDate(selectedDate);
  };

  const m = data.metrics;
  const g = data.goals;
  const todayKey = getDateKeyInTimezone(new Date(), preferences.timezone || "UTC");

  const metricCards = [
    {
      label: "Sleep Duration",
      value: formatDurationMinutes(m.sleepDurationMinutes),
      sub: g.sleep_minutes_target
        ? `Target ${formatDurationMinutes(g.sleep_minutes_target)}`
        : "No sleep logged",
      hasData: m.sleepDurationMinutes !== null,
      href: "/sleep",
    },
    {
      label: "Sleep Quality",
      value: m.sleepQuality !== null ? `${m.sleepQuality}/10` : "—",
      sub: m.sleepQuality !== null ? "Perceived quality" : "Tap to log sleep",
      hasData: m.sleepQuality !== null,
      href: "/sleep",
    },
    {
      label: "Calories",
      value:
        m.caloriesConsumed !== null
          ? formatNumber(m.caloriesConsumed, preferences.regional_format)
          : "—",
      sub: m.caloriesConsumed !== null ? "kcal consumed" : "No meals logged",
      hasData: m.caloriesConsumed !== null,
      href: "/nutrition",
    },
    {
      label: "Protein",
      value:
        m.proteinConsumedG !== null
          ? `${formatNumber(m.proteinConsumedG, preferences.regional_format)} g`
          : "—",
      sub: g.protein_g_target
        ? `Goal ${formatNumber(g.protein_g_target, preferences.regional_format)} g`
        : "Macro intake",
      hasData: m.proteinConsumedG !== null,
      href: "/nutrition",
    },
    {
      label: "Water Intake",
      value:
        m.waterIntakeMl !== null
          ? formatFluidVolume(m.waterIntakeMl, data.unitSystem)
          : "—",
      sub: g.water_ml_target
        ? `Goal ${formatFluidVolume(g.water_ml_target, data.unitSystem)}`
        : "Hydration",
      hasData: m.waterIntakeMl !== null,
      href: "/nutrition",
    },
    {
      label: "Steps",
      value: m.steps !== null ? formatNumber(m.steps, preferences.regional_format) : "—",
      sub: g.steps_target
        ? `Goal ${formatNumber(g.steps_target, preferences.regional_format)}`
        : "Daily movement",
      hasData: m.steps !== null,
      href: "/activity",
    },
    {
      label: "Exercise",
      value: m.exerciseMinutes !== null ? `${m.exerciseMinutes} min` : "—",
      sub: g.exercise_minutes_target
        ? `Goal ${g.exercise_minutes_target} min`
        : "Training duration",
      hasData: m.exerciseMinutes !== null,
      href: "/activity",
    },
    {
      label: "Mood",
      value: m.moodLabel ? m.moodLabel.charAt(0).toUpperCase() + m.moodLabel.slice(1) : "—",
      sub: m.moodIntensity !== null ? `Intensity ${m.moodIntensity}/10` : "No check-in",
      hasData: m.moodLabel !== null,
      href: "/mind",
    },
    {
      label: "Energy",
      value: m.energyLevel !== null ? `${m.energyLevel}/10` : "—",
      sub: m.energyLevel !== null ? "Self-reported" : "Tap to record",
      hasData: m.energyLevel !== null,
      href: "/mind",
    },
    {
      label: "Stress",
      value: m.stressLevel !== null ? `${m.stressLevel}/10` : "—",
      sub: m.stressLevel !== null ? "Self-reported" : "Tap to record",
      hasData: m.stressLevel !== null,
      href: "/mind",
    },
  ];

  const loggedSignalsCount = [
    m.sleepDurationMinutes,
    m.caloriesConsumed,
    m.waterIntakeMl,
    m.exerciseMinutes,
    m.moodLabel,
  ].filter((v) => v !== null).length;

  const focusBriefing = (() => {
    switch (preferences.primary_focus) {
      case "sleep":
        return {
          focus: "Sleep & recovery",
          summary:
            m.sleepDurationMinutes !== null
              ? `You logged ${formatDurationMinutes(m.sleepDurationMinutes)} of sleep for this day.`
              : "There is no sleep entry in the selected day's records.",
          action: m.sleepDurationMinutes !== null ? "Review sleep" : "Log sleep",
          tab: m.sleepDurationMinutes !== null ? undefined : "sleep",
          href: m.sleepDurationMinutes !== null ? "/sleep" : undefined,
        };
      case "nutrition":
        return {
          focus: "Nutrition & hydration",
          summary:
            m.caloriesConsumed !== null || m.waterIntakeMl !== null
              ? `${m.caloriesConsumed !== null ? `${formatNumber(m.caloriesConsumed, preferences.regional_format)} kcal from meals` : "No meals logged"}${m.waterIntakeMl !== null ? ` · ${formatNumber(m.waterIntakeMl, preferences.regional_format)} ml water` : ""}.`
              : "There are no meal or water entries in the selected day's records.",
          action: m.caloriesConsumed === null ? "Log a meal" : "Review nutrition",
          tab: m.caloriesConsumed === null ? "meal" : undefined,
          href: m.caloriesConsumed !== null ? "/nutrition" : undefined,
        };
      case "movement":
        return {
          focus: "Movement",
          summary:
            m.exerciseMinutes !== null || m.steps !== null
              ? `${m.exerciseMinutes !== null ? `${formatNumber(m.exerciseMinutes, preferences.regional_format)} minutes of activity` : "No activity duration logged"}${m.steps !== null ? ` · ${formatNumber(m.steps, preferences.regional_format)} steps` : ""}.`
              : "There is no movement entry in the selected day's records.",
          action: m.exerciseMinutes === null && m.steps === null ? "Log movement" : "Review activity",
          tab:
            m.exerciseMinutes === null && m.steps === null ? "activity" : undefined,
          href:
            m.exerciseMinutes !== null || m.steps !== null ? "/activity" : undefined,
        };
      case "mindfulness":
        return {
          focus: "Mood & mindfulness",
          summary: m.moodLabel
            ? `Your recorded check-in is ${m.moodLabel}${m.moodIntensity !== null ? `, intensity ${m.moodIntensity}/10` : ""}.`
            : "There is no mood check-in in the selected day's records.",
          action: m.moodLabel ? "Review check-in" : "Check in",
          tab: m.moodLabel ? undefined : "mood",
          href: m.moodLabel ? "/mind" : undefined,
        };
      case "habits":
        return {
          focus: "Daily habits",
          summary:
            data.habitsSummary.total > 0
              ? `${data.habitsSummary.completed} of ${data.habitsSummary.total} habits are marked complete for this day.`
              : "You have not added any habits yet.",
          action: data.habitsSummary.total > 0 ? "Review habits" : "Set up a habit",
          href: "/habits",
        };
      default: {
        const nextUnlogged = [
          { logged: m.sleepDurationMinutes !== null, label: "sleep", tab: "sleep" },
          { logged: m.caloriesConsumed !== null, label: "a meal", tab: "meal" },
          { logged: m.waterIntakeMl !== null, label: "water", tab: "water" },
          { logged: m.exerciseMinutes !== null, label: "movement", tab: "activity" },
          { logged: m.moodLabel !== null, label: "a mood check-in", tab: "mood" },
        ].find((signal) => !signal.logged);
        return {
          focus: "Consistency",
          summary:
            loggedSignalsCount === 5
              ? `There are entries across all five core domains for this day.`
              : `${loggedSignalsCount} of 5 core domains have entries for this day.`,
          action: nextUnlogged ? `Log ${nextUnlogged.label}` : "Review insights",
          tab: nextUnlogged?.tab,
          href: nextUnlogged ? undefined : "/insights",
        };
      }
    }
  })();

  const displayName = profile.display_name.trim().split(/\s+/)[0];

  const morningBriefText = (() => {
    const parts: string[] = [focusBriefing.summary];
    if (selectedDate === todayKey && playbookSummary?.activeTrial) {
      parts.push(
        `Your body test "${playbookSummary.activeTrial.title}" is on day ${playbookSummary.activeTrial.daysLogged} of ${playbookSummary.activeTrial.targetDays}.`
      );
    }
    if (selectedDate === todayKey && playbookSummary?.provenTrial) {
      parts.push(
        `Proven so far: ${playbookSummary.provenTrial.title} (${playbookSummary.provenTrial.deltaText}).`
      );
    }
    return parts.join(" ");
  })();

  const speakMorningBrief = async () => {
    if (speakingBrief) {
      stopBrief();
      return;
    }
    setSpeakingBrief(true);
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: morningBriefText,
          languageCode: preferences.assistant_language || "en-IN",
        }),
      });
      if (!res.ok) {
        stopBrief();
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      briefUrlRef.current = url;
      const audio = new Audio(url);
      briefAudioRef.current = audio;
      briefMeterStopRef.current = startAudioAmplitudeMeter(audio, setBriefAmplitude);
      audio.onended = stopBrief;
      audio.onerror = stopBrief;
      await audio.play();
    } catch {
      stopBrief();
    }
  };

  return (
    <div className="dashboard-route-enter space-y-8">
      {/* Minimal Top Row */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="font-mono-ui text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span lang={preferences.regional_format} dir="auto">
              {data.formattedDate}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-light tracking-tight text-[var(--text-1)] mt-1">
            {data.greeting} {displayName && displayName !== "GRIT" ? displayName : ""}
          </h1>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundOn ? "Mute UI chimes" : "Enable UI chimes"}
          title={soundOn ? "Chimes ON" : "Chimes muted"}
          className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-1)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
        >
          {soundOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
        </button>
      </header>

      {/* Calm 1-Screen Voice Centerpiece */}
      <Surface
        className={cn(
          "dashboard-card-enter px-6 py-10 sm:py-14 flex flex-col items-center text-center space-y-5",
          beamPulse && "grit-beam-highlight"
        )}
      >
        <AudioReactiveOrb
          state={speakingBrief ? "speaking" : "idle"}
          amplitude={briefAmplitude}
          size="lg"
          onClick={() => (speakingBrief ? stopBrief() : openVoiceWith())}
          ariaLabel={speakingBrief ? "Stop daily brief" : "Speak to GRIT"}
        />

        <p
          key={focusBriefing.summary}
          className="brief-blur-reveal font-serif-editorial text-base sm:text-lg text-[var(--text-1)] leading-relaxed max-w-lg"
        >
          {focusBriefing.summary}
        </p>

        <div className="flex items-center gap-4 font-mono-ui text-[11px] text-[var(--text-muted)]">
          <button
            type="button"
            onClick={speakMorningBrief}
            className="inline-flex items-center gap-1.5 text-[var(--text-2)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
          >
            {speakingBrief ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
            {speakingBrief ? "Stop" : "Listen"}
          </button>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3" />
            Journal {preferences.ai_share_journal ? "shared" : "locked"}
          </span>
          {beamPulse ? (
            <>
              <span>·</span>
              <span className="text-[var(--text-1)]">Synced</span>
            </>
          ) : null}
        </div>
      </Surface>

      {/* 3 Minimal Cards */}
      <div className="grid sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setShowFullDay(true)}
          className="grit-specular group text-left border border-[var(--border)] bg-[var(--surface-1)] rounded-[4px] p-4 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
        >
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Today
          </div>
          <div className="mt-1.5 font-display text-xl font-light text-[var(--text-1)] tabular-nums">
            {loggedSignalsCount}/5 logged
          </div>
          <div className="mt-1 font-mono-ui text-[10px] text-[var(--text-muted)] flex items-center justify-between">
            <span>
              {data.habitsSummary.total > 0
                ? `${data.habitsSummary.completed}/${data.habitsSummary.total} habits`
                : "Tap to view day"}
            </span>
            <ArrowRight className="w-3 h-3 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
          </div>
        </button>

        <Link
          href="/biology"
          className="grit-specular group border border-[var(--border)] bg-[var(--surface-1)] rounded-[4px] p-4 hover:border-[var(--border-strong)] transition-colors"
        >
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Active Test
          </div>
          <div className="mt-1.5 text-sm text-[var(--text-1)] truncate">
            {playbookSummary?.activeTrial?.title ?? "Start a 2-week test"}
          </div>
          <div className="mt-1.5 font-mono-ui text-[10px] text-[var(--text-muted)] flex items-center justify-between">
            <span className="tabular-nums">
              {playbookSummary?.activeTrial
                ? `Day ${Math.round(animatedDaysLogged)}/${playbookSummary.activeTrial.targetDays}`
                : "Pick one"}
            </span>
            <ArrowRight className="w-3 h-3 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
          </div>
        </Link>

        <Link
          href="/biology"
          className="grit-specular group border border-[var(--border)] bg-[var(--surface-1)] rounded-[4px] p-4 hover:border-[var(--border-strong)] transition-colors"
        >
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            What Works
          </div>
          <div className="mt-1.5 text-sm text-[var(--text-1)] truncate">
            {playbookSummary?.provenTrial?.title ?? `${Math.round(animatedLabCount)} lab markers`}
          </div>
          <div className="mt-1.5 font-mono-ui text-[10px] text-[var(--text-muted)] flex items-center justify-between">
            <span className="tabular-nums">
              {playbookSummary?.provenTrial
                ? `${playbookSummary.provenTrial.deltaText} · ${Math.round(animatedCertainty)}% sure`
                : "Open Playbook"}
            </span>
            <ArrowRight className="w-3 h-3 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
          </div>
        </Link>
      </div>

      {/* Progressive Disclosure Toggle */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => setShowFullDay((v) => !v)}
          className="font-mono-ui text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
        >
          {showFullDay ? "Hide full day ↑" : "View full day ↓"}
        </button>
      </div>

      {showFullDay ? (
      <div className="dashboard-route-enter space-y-8 pt-4 border-t border-[var(--border)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center border border-[var(--border)] rounded-[4px] bg-[var(--surface-1)]">
            <button
              type="button"
              onClick={() => changeDate(-1)}
              aria-label="Previous day"
              className="h-8 px-2.5 text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              aria-label="Select date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  loadDate(e.target.value);
                }
              }}
              className="h-8 bg-transparent px-2 font-mono-ui text-xs text-[var(--text-1)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => changeDate(1)}
              disabled={selectedDate >= todayKey}
              aria-label="Next day"
              className="h-8 px-2.5 text-[var(--text-2)] hover:text-[var(--text-1)] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <Button size="sm" variant="primary" onClick={() => setQuickAddOpen(true, "meal")}>
            <Plus className="w-3.5 h-3.5" />
            Quick Add
          </Button>
        </div>

      {/* Quick Actions Bar */}
      <section aria-label="Quick actions" className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setQuickAddOpen(true, "meal")}>
          + Meal
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "water")}>
          + Water
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "mood")}>
          + Mood
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "sleep")}>
          + Sleep
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "activity")}>
          + Exercise
        </Button>
        <Link href="/habits">
          <Button size="sm" type="button">
            + Habit
          </Button>
        </Link>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "nl")}>
          AI Natural Log
        </Button>
      </section>

      <details
        aria-label="Daily metrics"
        className={loading ? "opacity-60 transition-opacity" : ""}
      >
        <summary className="cursor-pointer list-none border-b border-[var(--border)] py-3 font-mono-ui text-xs text-[var(--text-2)] hover:text-[var(--text-1)]">
          Explore all {metricCards.length} metrics
        </summary>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {metricCards.map((card) => (
            <Link key={card.label} href={card.href} className="group block">
              <Surface className="dashboard-card-enter h-full p-4 transition-colors group-hover:border-[var(--border-strong)] group-hover:bg-[var(--surface-2)]">
                <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {card.label}
                </div>
                <div className="mt-2 font-mono-ui text-2xl font-medium tabular-nums text-[var(--text-1)]">
                  {card.value}
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--text-2)]">{card.sub}</div>
              </Surface>
            </Link>
          ))}
        </div>
      </details>

      {/* Chronological Timeline & Daily Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Timeline */}
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="font-display text-xl font-light">Daily Timeline</h2>
              <p className="text-xs text-[var(--text-2)]">
                Chronological events logged for {selectedDate}
              </p>
            </div>
            <span className="font-mono-ui text-[11px] text-[var(--text-muted)]">
              {data.timeline.length} events
            </span>
          </div>

          {data.timeline.length === 0 ? (
            <EmptyState
              title="Nothing logged yet for this day"
              description="Use Quick Add above to record sleep, meals, hydration, workouts, or mood check-ins. GRIT never fabricates entries."
              action={
                <Button variant="primary" size="sm" onClick={() => setQuickAddOpen(true, "meal")}>
                  Log First Entry
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.timeline.map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="flex items-start gap-4 py-3 hover:bg-[var(--surface-2)]/50 px-2 -mx-2 rounded-[4px] transition-colors"
                >
                  <span className="font-mono-ui text-xs text-[var(--text-muted)] w-12 shrink-0 pt-0.5">
                    {ev.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-1)]">{ev.title}</span>
                      <span className="font-mono-ui text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] border border-[var(--border)] px-1.5 py-0.2">
                        {ev.module}
                      </span>
                      {ev.estimated ? (
                        <span className="font-mono-ui text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] border border-[var(--border)] px-1.5 py-0.2">
                          Estimate
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--text-2)] mt-0.5 truncate">{ev.detail}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Surface>

        {/* Daily Summary */}
        <div className="lg:col-span-5 space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-xl font-light">Daily Summary</h2>
              <Link
                href="/settings"
                className="font-mono-ui text-[11px] text-[var(--text-2)] hover:text-[var(--text-1)] underline"
              >
                Edit goals
              </Link>
            </div>

            <div className="space-y-3">
              <ProgressBar
                label="Nutrition (Calories)"
                value={m.caloriesConsumed ?? 0}
                max={g.calories_target}
                valueText={
                  g.calories_target
                    ? `${m.caloriesConsumed ?? 0} / ${g.calories_target} kcal`
                    : `${m.caloriesConsumed ?? 0} kcal (no goal set)`
                }
              />
              <ProgressBar
                label="Protein"
                value={m.proteinConsumedG ?? 0}
                max={g.protein_g_target}
                valueText={
                  g.protein_g_target
                    ? `${m.proteinConsumedG ?? 0} / ${g.protein_g_target} g`
                    : `${m.proteinConsumedG ?? 0} g`
                }
              />
              <ProgressBar
                label="Hydration"
                value={m.waterIntakeMl ?? 0}
                max={g.water_ml_target}
                valueText={
                  g.water_ml_target
                    ? `${formatFluidVolume(m.waterIntakeMl ?? 0, data.unitSystem)} / ${formatFluidVolume(
                        g.water_ml_target,
                        data.unitSystem
                      )}`
                    : formatFluidVolume(m.waterIntakeMl ?? 0, data.unitSystem)
                }
              />
              <ProgressBar
                label="Sleep"
                value={m.sleepDurationMinutes ?? 0}
                max={g.sleep_minutes_target}
                valueText={
                  g.sleep_minutes_target
                    ? `${formatDurationMinutes(m.sleepDurationMinutes)} / ${formatDurationMinutes(
                        g.sleep_minutes_target
                      )}`
                    : formatDurationMinutes(m.sleepDurationMinutes)
                }
              />
              <ProgressBar
                label="Exercise"
                value={m.exerciseMinutes ?? 0}
                max={g.exercise_minutes_target}
                valueText={
                  g.exercise_minutes_target
                    ? `${m.exerciseMinutes ?? 0} / ${g.exercise_minutes_target} min`
                    : `${m.exerciseMinutes ?? 0} min`
                }
              />
            </div>
          </Surface>

          {/* Today's Habits */}
          <Surface className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-xl font-light">Daily Habits</h2>
              <Link
                href="/habits"
                className="font-mono-ui text-[11px] text-[var(--text-2)] hover:text-[var(--text-1)]"
              >
                {data.habitsSummary.completed}/{data.habitsSummary.total} done
              </Link>
            </div>

            {data.habitsSummary.habits.length === 0 ? (
              <EmptyState
                title="No habits configured"
                description="Create custom daily or weekly habits to track consistency."
                action={
                  <Link href="/habits">
                    <Button size="sm">Manage Habits</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-1.5">
                {data.habitsSummary.habits.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHabit(h.id, h.stats.completedToday)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-[var(--border)] rounded-[4px] hover:bg-[var(--surface-2)] text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-4 h-4 flex items-center justify-center border rounded-[2px] ${
                          h.stats.completedToday
                            ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border-strong)]"
                        }`}
                      >
                        {h.stats.completedToday ? <Check className="w-3 h-3" /> : null}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          h.stats.completedToday
                            ? "text-[var(--text-2)] line-through"
                            : "text-[var(--text-1)]"
                        }`}
                      >
                        {h.name}
                      </span>
                    </div>
                    <span className="font-mono-ui text-[10px] text-[var(--text-muted)] shrink-0">
                      {h.stats.currentStreak}d streak
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>
      </div>
      ) : null}
    </div>
  );
}
