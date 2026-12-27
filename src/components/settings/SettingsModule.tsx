"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Input,
  Select,
  SectionHeading,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { useGrit } from "@/components/layout/GritContext";
import { useTheme } from "@/components/layout/ThemeProvider";
import { SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";
import type {
  CoachingStyle,
  DailyGoals,
  PrimaryFocus,
  Profile,
  RegionalFormat,
  ThemeMode,
  UnitSystem,
  UserPreferences,
  WeekStart,
} from "@/types/grit";

const COMMON_TIMEZONES = [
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

const COMMON_REGIONAL_FORMATS = [
  "en-US",
  "en-GB",
  "en-IN",
  "de-DE",
  "fr-FR",
  "es-ES",
  "ja-JP",
  "ar-SA",
];

export function SettingsModule({
  initialProfile,
  initialPreferences,
  initialGoals,
}: {
  initialProfile: Profile;
  initialPreferences: UserPreferences;
  initialGoals: DailyGoals;
}) {
  const router = useRouter();
  const { refreshSettings } = useGrit();
  const { setTheme } = useTheme();

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);

  // Profile
  const [displayName, setDisplayName] = useState(initialProfile.display_name);
  const [dob, setDob] = useState(initialProfile.date_of_birth ?? "");
  const [heightCm, setHeightCm] = useState(
    initialProfile.height_cm !== null ? String(initialProfile.height_cm) : ""
  );
  const [profileNotes, setProfileNotes] = useState(initialProfile.notes ?? "");

  // Preferences
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(initialPreferences.unit_system);
  const [timezone, setTimezone] = useState(initialPreferences.timezone);
  const [regionalFormat, setRegionalFormat] = useState<RegionalFormat>(
    initialPreferences.regional_format
  );
  const [weekStart, setWeekStart] = useState<WeekStart>(initialPreferences.week_start);
  const [assistantLanguage, setAssistantLanguage] = useState(
    initialPreferences.assistant_language
  );
  const [primaryFocus, setPrimaryFocus] = useState<PrimaryFocus>(
    initialPreferences.primary_focus
  );
  const [coachingStyle, setCoachingStyle] = useState<CoachingStyle>(
    initialPreferences.coaching_style
  );
  const [themePref, setThemePref] = useState<ThemeMode>(initialPreferences.theme);
  const [aiEnabled, setAiEnabled] = useState(initialPreferences.ai_enabled);
  const [aiShareJournal, setAiShareJournal] = useState(initialPreferences.ai_share_journal);
  const [aiShareBody, setAiShareBody] = useState(initialPreferences.ai_share_body_metrics);
  const [habitReminders, setHabitReminders] = useState(initialPreferences.habit_reminders_enabled);
  const [reminderTime, setReminderTime] = useState(
    initialPreferences.default_reminder_time ?? "20:00"
  );

  // Goals (all nullable/optional)
  const [caloriesTarget, setCaloriesTarget] = useState(
    initialGoals.calories_target !== null ? String(initialGoals.calories_target) : ""
  );
  const [proteinTarget, setProteinTarget] = useState(
    initialGoals.protein_g_target !== null ? String(initialGoals.protein_g_target) : ""
  );
  const [carbsTarget, setCarbsTarget] = useState(
    initialGoals.carbs_g_target !== null ? String(initialGoals.carbs_g_target) : ""
  );
  const [fatTarget, setFatTarget] = useState(
    initialGoals.fat_g_target !== null ? String(initialGoals.fat_g_target) : ""
  );
  const [fibreTarget, setFibreTarget] = useState(
    initialGoals.fibre_g_target !== null ? String(initialGoals.fibre_g_target) : ""
  );
  const [waterTarget, setWaterTarget] = useState(
    initialGoals.water_ml_target !== null ? String(initialGoals.water_ml_target) : ""
  );
  const [sleepTargetHours, setSleepTargetHours] = useState(
    initialGoals.sleep_minutes_target !== null
      ? String(Number((initialGoals.sleep_minutes_target / 60).toFixed(1)))
      : ""
  );
  const [stepsTarget, setStepsTarget] = useState(
    initialGoals.steps_target !== null ? String(initialGoals.steps_target) : ""
  );
  const [exerciseTarget, setExerciseTarget] = useState(
    initialGoals.exercise_minutes_target !== null
      ? String(initialGoals.exercise_minutes_target)
      : ""
  );

  const toNullableNumber = (s: string) => (s.trim() === "" ? null : Number(s));

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            display_name: displayName.trim() || "GRIT User",
            date_of_birth: dob.trim() || null,
            height_cm: toNullableNumber(heightCm),
            notes: profileNotes.trim() || null,
          },
          preferences: {
            unit_system: unitSystem,
            timezone,
            regional_format: regionalFormat,
            week_start: weekStart,
            assistant_language: assistantLanguage,
            primary_focus: primaryFocus,
            coaching_style: coachingStyle,
            theme: themePref,
            ai_enabled: aiEnabled,
            ai_share_journal: aiShareJournal,
            ai_share_body_metrics: aiShareBody,
            habit_reminders_enabled: habitReminders,
            default_reminder_time: reminderTime || null,
          },
          goals: {
            calories_target: toNullableNumber(caloriesTarget),
            protein_g_target: toNullableNumber(proteinTarget),
            carbs_g_target: toNullableNumber(carbsTarget),
            fat_g_target: toNullableNumber(fatTarget),
            fibre_g_target: toNullableNumber(fibreTarget),
            water_ml_target: toNullableNumber(waterTarget),
            sleep_minutes_target:
              sleepTargetHours.trim() === ""
                ? null
                : Math.round(Number(sleepTargetHours) * 60),
            steps_target: toNullableNumber(stepsTarget),
            exercise_minutes_target: toNullableNumber(exerciseTarget),
          },
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save settings.");
      setTheme(themePref);
      await refreshSettings();
      setStatusMsg("Settings saved.");
      router.refresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    const res = await fetch("/api/settings/export");
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `grit-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadDemo = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/dev/seed", { method: "POST" });
      if (res.ok) {
        setStatusMsg("Isolated 10-day demo dataset loaded (marked is_demo=true).");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/dev/seed", { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`Removed ${data.deleted} isolated demo records.`);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/settings/account", { method: "DELETE" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Settings"
        subtitle="Personal profile, regional display, agent preferences, daily goals, AI privacy controls, and data ownership."
      />

      {statusMsg ? (
        <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 py-2.5 text-xs text-[var(--text-1)]">
          {statusMsg}
        </div>
      ) : null}

      <form onSubmit={handleSaveAll} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile */}
          <Surface className="p-5 space-y-4">
            <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
              Personal Profile
            </h3>
            <div>
              <FieldLabel>Name</FieldLabel>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel hint="Optional">Date of Birth</FieldLabel>
                <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              </div>
              <div>
                <FieldLabel hint="Optional">Height (cm)</FieldLabel>
                <Input
                  type="number"
                  step="0.1"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </div>
            </div>
            <div>
              <FieldLabel>Personal Notes</FieldLabel>
              <Textarea
                rows={2}
                value={profileNotes}
                onChange={(e) => setProfileNotes(e.target.value)}
              />
            </div>
          </Surface>

          {/* Display, Units & Timezone */}
          <Surface className="p-5 space-y-4">
            <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
              Locale, Units &amp; Appearance
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Unit System</FieldLabel>
                <Select
                  value={unitSystem}
                  onChange={(e) => setUnitSystem(e.target.value as UnitSystem)}
                >
                  <option value="metric">Metric (kg, km, ml)</option>
                  <option value="imperial">Imperial (lb, mi, fl oz)</option>
                </Select>
              </div>
              <div>
                <FieldLabel>Regional Format</FieldLabel>
                <Input
                  list="settings-regional-formats"
                  value={regionalFormat}
                  onChange={(e) => {
                    const format = e.target.value;
                    setRegionalFormat(format);
                    setWeekStart(format === "en-US" ? "sunday" : "monday");
                  }}
                />
                <datalist id="settings-regional-formats">
                  {COMMON_REGIONAL_FORMATS.map((format) => (
                    <option key={format} value={format} />
                  ))}
                </datalist>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  BCP 47 locale tag controls dates and numbers, e.g. de-DE.
                </p>
              </div>
              <div>
                <FieldLabel>Theme</FieldLabel>
                <Select
                  value={themePref}
                  onChange={(e) => setThemePref(e.target.value as ThemeMode)}
                >
                  <option value="dark">Dark (#0A0A0A)</option>
                  <option value="light">Light (#FFFFFF)</option>
                  <option value="system">System</option>
                </Select>
              </div>
            </div>
            <div>
              <FieldLabel>Timezone</FieldLabel>
              <Input list="settings-timezones" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              <datalist id="settings-timezones">
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                Use an IANA time zone, e.g. Europe/Paris.
              </p>
            </div>
            <div>
              <FieldLabel>Week Starts On</FieldLabel>
              <Select
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value as WeekStart)}
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-[var(--text-1)]">
                <input
                  type="checkbox"
                  checked={habitReminders}
                  onChange={(e) => setHabitReminders(e.target.checked)}
                />
                Habit reminders enabled
              </label>
              <div>
                <FieldLabel>Default Reminder Time</FieldLabel>
                <Input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Reminder preferences are saved, but GRIT does not send notifications yet.
            </p>
          </Surface>
        </div>

        <Surface className="p-5 space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">GRIT Agent Preferences</h3>
            <p className="text-xs text-[var(--text-2)]">
              These choices guide GRIT&apos;s voice and insight replies. Your tracking data remains the source of truth.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Current Focus</FieldLabel>
              <Select
                value={primaryFocus}
                onChange={(e) => setPrimaryFocus(e.target.value as PrimaryFocus)}
              >
                <option value="consistency">Build consistency</option>
                <option value="sleep">Sleep &amp; recovery</option>
                <option value="nutrition">Nutrition &amp; hydration</option>
                <option value="movement">Movement</option>
                <option value="mindfulness">Mood &amp; mindfulness</option>
                <option value="habits">Daily habits</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Coaching Style</FieldLabel>
              <Select
                value={coachingStyle}
                onChange={(e) => setCoachingStyle(e.target.value as CoachingStyle)}
              >
                <option value="supportive">Supportive</option>
                <option value="direct">Direct</option>
                <option value="data_led">Data-led</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Voice &amp; Insight Language</FieldLabel>
              <Select
                value={assistantLanguage}
                onChange={(e) => setAssistantLanguage(e.target.value)}
              >
                {SARVAM_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.label} · {language.nativeLabel}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            The app interface is currently available in English. Regional format controls date and number display.
          </p>
        </Surface>

        {/* Daily Goals */}
        <Surface className="p-5 space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">Daily Goals (Optional)</h3>
            <p className="text-xs text-[var(--text-2)]">
              Leave any field blank to track without a prescribed target.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <FieldLabel>Calories (kcal)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={caloriesTarget}
                onChange={(e) => setCaloriesTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Protein (g)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={proteinTarget}
                onChange={(e) => setProteinTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Carbs (g)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={carbsTarget}
                onChange={(e) => setCarbsTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Fat (g)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={fatTarget}
                onChange={(e) => setFatTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Fibre (g)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={fibreTarget}
                onChange={(e) => setFibreTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Water (ml)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={waterTarget}
                onChange={(e) => setWaterTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Sleep (hours)</FieldLabel>
              <Input
                type="number"
                step="0.5"
                placeholder="Unset"
                value={sleepTargetHours}
                onChange={(e) => setSleepTargetHours(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Steps</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={stepsTarget}
                onChange={(e) => setStepsTarget(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Exercise (min)</FieldLabel>
              <Input
                type="number"
                placeholder="Unset"
                value={exerciseTarget}
                onChange={(e) => setExerciseTarget(e.target.value)}
              />
            </div>
          </div>
        </Surface>

        {/* AI & Privacy Controls */}
        <Surface className="p-5 space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">AI &amp; Privacy Controls</h3>
            <p className="text-xs text-[var(--text-2)]">
              AI requests run exclusively on the backend and minimise shared context.
            </p>
          </div>
          <div className="space-y-3 text-sm">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
              />
              <span>Enable GRIT AI features (food photo estimation, natural-language logging, voice and insights)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={aiShareBody}
                disabled={!aiEnabled}
                onChange={(e) => setAiShareBody(e.target.checked)}
              />
              <span className={!aiEnabled ? "text-[var(--text-muted)]" : ""}>
                Include body metrics summary in GRIT Intelligence Q&amp;A
              </span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={aiShareJournal}
                disabled={!aiEnabled}
                onChange={(e) => setAiShareJournal(e.target.checked)}
              />
              <span className={!aiEnabled ? "text-[var(--text-muted)]" : ""}>
                Include private journal excerpts when asking GRIT Intelligence (off by default)
              </span>
            </label>
          </div>
        </Surface>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="lg" disabled={busy}>
            {busy ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>

      {/* Data Ownership, Demo Isolation & Account Deletion */}
      <Surface className="p-5 space-y-4">
        <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
          Data Ownership &amp; Account
        </h3>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={handleExport}>
            <Download className="w-3.5 h-3.5" />
            Export All Data (JSON)
          </Button>
          <Button type="button" onClick={handleLoadDemo} disabled={busy}>
            Load Isolated 10-Day Demo Data
          </Button>
          <Button type="button" onClick={handleClearDemo} disabled={busy}>
            Remove Demo Data
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => setDeleteAccountOpen(true)}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account &amp; Data
          </Button>
        </div>
      </Surface>

      <ConfirmDialog
        open={deleteAccountOpen}
        title="Permanently delete account and all records"
        message="This removes all sleep, nutrition, activity, mood, journal, body metric, habit, and report records permanently. Export your JSON backup first if needed."
        confirmLabel="Delete Permanently"
        onCancel={() => setDeleteAccountOpen(false)}
        onConfirm={handleDeleteAccount}
        busy={busy}
      />
    </div>
  );
}
