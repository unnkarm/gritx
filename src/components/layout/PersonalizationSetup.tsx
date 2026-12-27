"use client";

import React, { useState } from "react";
import { useGrit } from "./GritContext";
import { Button, Input, Select } from "@/components/ui/primitives";
import { SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";
import type {
  CoachingStyle,
  PrimaryFocus,
  RegionalFormat,
  UnitSystem,
  WeekStart,
} from "@/types/grit";

const FOCUS_OPTIONS: Array<{ value: PrimaryFocus; label: string }> = [
  { value: "consistency", label: "Build consistency" },
  { value: "sleep", label: "Sleep & recovery" },
  { value: "nutrition", label: "Nutrition & hydration" },
  { value: "movement", label: "Movement" },
  { value: "mindfulness", label: "Mood & mindfulness" },
  { value: "habits", label: "Daily habits" },
];

const COACHING_OPTIONS: Array<{ value: CoachingStyle; label: string; detail: string }> = [
  { value: "supportive", label: "Supportive", detail: "Warm, no pressure" },
  { value: "direct", label: "Direct", detail: "Clear and concise" },
  { value: "data_led", label: "Data-led", detail: "Grounded in your logs" },
];

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const REGIONAL_FORMATS = ["en-US", "en-GB", "en-IN", "de-DE", "fr-FR", "es-ES", "ja-JP", "ar-SA"];

export function PersonalizationSetup() {
  const { preferences, refreshSettings } = useGrit();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [primaryFocus, setPrimaryFocus] = useState<PrimaryFocus>(preferences.primary_focus);
  const [coachingStyle, setCoachingStyle] = useState<CoachingStyle>(preferences.coaching_style);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(preferences.unit_system);
  const [regionalFormat, setRegionalFormat] = useState<RegionalFormat>(preferences.regional_format);
  const [weekStart, setWeekStart] = useState<WeekStart>(preferences.week_start);
  const [timezone, setTimezone] = useState(preferences.timezone);
  const [assistantLanguage, setAssistantLanguage] = useState(preferences.assistant_language);
  const [remindersEnabled, setRemindersEnabled] = useState(preferences.habit_reminders_enabled);
  const [reminderTime, setReminderTime] = useState(
    preferences.default_reminder_time ?? "20:00"
  );

  if (preferences.onboarding_completed) return null;

  const save = async (skipSetup: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferences: skipSetup
            ? { onboarding_completed: true }
            : {
                primary_focus: primaryFocus,
                coaching_style: coachingStyle,
                unit_system: unitSystem,
                regional_format: regionalFormat,
                week_start: weekStart,
                timezone,
                assistant_language: assistantLanguage,
                habit_reminders_enabled: remindersEnabled,
                default_reminder_time: reminderTime || null,
                onboarding_completed: true,
              },
        }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(result.error || "Could not save your preferences.");
      }
      await refreshSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your preferences.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="personalization-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <section
        aria-labelledby="personalization-title"
        aria-modal="true"
        role="dialog"
        className="personalization-panel my-auto w-full max-w-xl border border-[var(--border-strong)] bg-[var(--surface-1)] p-5 shadow-2xl sm:p-7"
      >
        <div className="font-mono-ui text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          Personal setup · {step + 1} / 2
        </div>
        <h2
          id="personalization-title"
          className="mt-3 font-display text-3xl font-light tracking-tight text-[var(--text-1)]"
        >
          {step === 0 ? "What matters to you?" : "Make GRIT feel like yours."}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">
          {step === 0
            ? "Choose a starting point and how you like guidance. You can change these any time."
            : "Set your units, local time and language for voice and insight replies. The app interface is currently in English."}
        </p>

        {step === 0 ? (
          <div className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="setup-focus"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Your current focus
              </label>
              <Select
                id="setup-focus"
                value={primaryFocus}
                onChange={(event) => setPrimaryFocus(event.target.value as PrimaryFocus)}
              >
                {FOCUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>

            <fieldset>
              <legend className="mb-2 font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Coaching style
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {COACHING_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={coachingStyle === option.value}
                    onClick={() => setCoachingStyle(option.value)}
                    className={`border px-3 py-3 text-left transition-colors ${
                      coachingStyle === option.value
                        ? "border-[var(--text-1)] bg-[var(--surface-2)]"
                        : "border-[var(--border)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span className="block text-sm text-[var(--text-1)]">{option.label}</span>
                    <span className="mt-1 block text-xs text-[var(--text-muted)]">
                      {option.detail}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setup-units"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Units
              </label>
              <Select
                id="setup-units"
                value={unitSystem}
                onChange={(event) => setUnitSystem(event.target.value as UnitSystem)}
              >
                <option value="metric">Metric · kg, km, ml</option>
                <option value="imperial">Imperial · lb, mi, fl oz</option>
              </Select>
            </div>
            <div>
              <label
                htmlFor="setup-format"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Regional format
              </label>
              <Input
                id="setup-format"
                list="setup-regional-formats"
                value={regionalFormat}
                onChange={(event) => {
                  const format = event.target.value;
                  setRegionalFormat(format);
                  setWeekStart(format === "en-US" ? "sunday" : "monday");
                }}
              />
              <datalist id="setup-regional-formats">
                {REGIONAL_FORMATS.map((format) => (
                  <option key={format} value={format} />
                ))}
              </datalist>
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                Locale tag for dates and numbers, e.g. en-US, de-DE or ar-SA.
              </p>
            </div>
            <div>
              <label
                htmlFor="setup-timezone"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Time zone
              </label>
              <Input
                id="setup-timezone"
                list="setup-timezones"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
              />
              <datalist id="setup-timezones">
                {TIMEZONES.map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                Enter an IANA time zone if yours is not listed.
              </p>
            </div>
            <div>
              <label
                htmlFor="setup-week-start"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Week starts on
              </label>
              <Select
                id="setup-week-start"
                value={weekStart}
                onChange={(event) => setWeekStart(event.target.value as WeekStart)}
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="setup-language"
                className="mb-2 block font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]"
              >
                Voice &amp; insight language
              </label>
              <Select
                id="setup-language"
                value={assistantLanguage}
                onChange={(event) => setAssistantLanguage(event.target.value)}
              >
                {SARVAM_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.label} · {language.nativeLabel}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
              <label className="flex items-center gap-2 text-sm text-[var(--text-2)]">
                <input
                  type="checkbox"
                  checked={remindersEnabled}
                  onChange={(event) => setRemindersEnabled(event.target.checked)}
                />
                Habit reminders
              </label>
              {remindersEnabled ? (
                <label className="ml-auto flex items-center gap-2 text-xs text-[var(--text-2)]">
                  Preferred time
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(event) => setReminderTime(event.target.value)}
                    className="h-8 border border-[var(--border)] bg-[var(--bg)] px-2 text-[var(--text-1)]"
                  />
                </label>
              ) : null}
            </div>
            <p className="sm:col-span-2 text-xs text-[var(--text-muted)]">
              Reminder time is saved as a preference. GRIT does not send notifications yet.
            </p>
          </div>
        )}

        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-400">
            {error}
          </p>
        ) : null}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => save(true)}
            className="text-sm text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text-1)] hover:underline disabled:opacity-50"
          >
            Skip for now
          </button>
          <div className="flex gap-2">
            {step === 1 ? (
              <Button type="button" disabled={busy} onClick={() => setStep(0)}>
                Back
              </Button>
            ) : null}
            {step === 0 ? (
              <Button type="button" variant="primary" onClick={() => setStep(1)}>
                Continue
              </Button>
            ) : (
              <Button type="button" variant="primary" disabled={busy} onClick={() => save(false)}>
                {busy ? "Saving..." : "Save preferences"}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
