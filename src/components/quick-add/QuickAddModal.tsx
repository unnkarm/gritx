"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useGrit } from "@/components/layout/GritContext";
import { Button, FieldLabel, Input, Modal, Select, Textarea } from "@/components/ui/primitives";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";
import type { ParsedNaturalLog } from "@/lib/ai/gemini";

export function QuickAddModal() {
  const router = useRouter();
  const { quickAddOpen, setQuickAddOpen, quickAddTab, preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const [tab, setTab] = useState<string>(quickAddTab || "meal");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Sync tab when modal opens
  React.useEffect(() => {
    if (quickAddOpen && quickAddTab) {
      setTab(quickAddTab);
      setError(null);
      setSuccess(null);
    }
  }, [quickAddOpen, quickAddTab]);

  // Water form
  const [waterMl, setWaterMl] = useState("250");
  const [bevType, setBevType] = useState<"water" | "tea" | "coffee" | "electrolytes" | "other">("water");
  const [caffeineMg, setCaffeineMg] = useState("0");

  // Mood form
  const [moodLabel, setMoodLabel] = useState("calm");
  const [moodIntensity, setMoodIntensity] = useState("7");
  const [energyLevel, setEnergyLevel] = useState("7");
  const [stressLevel, setStressLevel] = useState("4");
  const [moodNotes, setMoodNotes] = useState("");

  // Meal quick form
  const [mealCategory, setMealCategory] = useState<"breakfast" | "lunch" | "dinner" | "snacks" | "other">("lunch");
  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [foodProtein, setFoodProtein] = useState("");
  const [foodCarbs, setFoodCarbs] = useState("");
  const [foodFat, setFoodFat] = useState("");

  // Sleep quick form
  const [bedtimeLocal, setBedtimeLocal] = useState(`${addDaysToDateKey(todayKey, -1)}T23:00`);
  const [wakeLocal, setWakeLocal] = useState(`${todayKey}T07:00`);
  const [sleepQuality, setSleepQuality] = useState("7");

  // Activity quick form
  const [activityType, setActivityType] = useState("walking");
  const [durationMin, setDurationMin] = useState("30");
  const [stepsCount, setStepsCount] = useState("");

  // Natural Language AI form
  const [nlText, setNlText] = useState("");
  const [nlPreview, setNlPreview] = useState<ParsedNaturalLog | null>(null);

  const done = (msg: string) => {
    setSuccess(msg);
    router.refresh();
    window.dispatchEvent(new CustomEvent("grit:data-updated"));
    setTimeout(() => {
      setQuickAddOpen(false);
      setSuccess(null);
      setNlPreview(null);
      setNlText("");
    }, 600);
  };

  const handleSaveWater = async (amountOverride?: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/nutrition/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_date: todayKey,
          amount_ml: amountOverride ?? Number(waterMl),
          beverage_type: bevType,
          caffeine_mg: Number(caffeineMg) || 0,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save hydration.");
      done("Hydration logged.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMood = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await Promise.all([
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "mood",
            data: {
              log_date: todayKey,
              mood_label: moodLabel,
              intensity: Number(moodIntensity),
              notes: moodNotes || null,
            },
          }),
        }),
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "energy",
            data: { log_date: todayKey, level: Number(energyLevel) },
          }),
        }),
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "stress",
            data: { log_date: todayKey, level: Number(stressLevel) },
          }),
        }),
      ]);
      done("Mind check-in saved.");
    } catch {
      setError("Failed to save mind check-in.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/nutrition/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meal_date: todayKey,
          category: mealCategory,
          items: [
            {
              name: foodName,
              quantity: 1,
              unit: "serving",
              calories: Number(foodCalories) || 0,
              protein_g: Number(foodProtein) || 0,
              carbs_g: Number(foodCarbs) || 0,
              fat_g: Number(foodFat) || 0,
            },
          ],
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save meal.");
      setFoodName("");
      done("Meal logged.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save meal.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sleep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          record_date: wakeLocal.slice(0, 10),
          bedtime: new Date(bedtimeLocal).toISOString(),
          wake_time: new Date(wakeLocal).toISOString(),
          sleep_quality: Number(sleepQuality),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save sleep.");
      done("Sleep saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save sleep.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_date: todayKey,
          activity_type: activityType,
          duration_minutes: Number(durationMin) || 0,
          steps: stepsCount ? Number(stepsCount) : null,
          intensity: "moderate",
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save activity.");
      done("Activity saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save activity.");
    } finally {
      setBusy(false);
    }
  };

  const handleParseNl = async () => {
    if (!nlText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/parse-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nlText, dateKey: todayKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not parse entry.");
      setNlPreview(data.parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse entry.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmNl = async () => {
    if (!nlPreview) return;
    setBusy(true);
    setError(null);
    try {
      let res: Response;
      if (nlPreview.kind === "sleep") {
        res = await fetch("/api/sleep", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...nlPreview.data, source: "ai_nl" }),
        });
      } else if (nlPreview.kind === "meal") {
        res = await fetch("/api/nutrition/meals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...nlPreview.data,
            source: "ai_nl",
            is_estimate: true,
            items: nlPreview.data.items.map((i) => ({ ...i, is_estimate: true })),
          }),
        });
      } else if (nlPreview.kind === "water") {
        res = await fetch("/api/nutrition/water", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nlPreview.data),
        });
      } else if (nlPreview.kind === "activity") {
        res = await fetch("/api/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...nlPreview.data, source: "ai_nl" }),
        });
      } else {
        res = await fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "mood", data: nlPreview.data }),
        });
      }
      if (!res.ok) throw new Error((await res.json()).error || "Failed to save parsed log.");
      done("Parsed record saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save parsed log.");
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: "meal", label: "Meal" },
    { id: "water", label: "Water" },
    { id: "mood", label: "Mind" },
    { id: "sleep", label: "Sleep" },
    { id: "activity", label: "Activity" },
    { id: "nl", label: "AI Log" },
  ];

  return (
    <Modal
      open={quickAddOpen}
      onClose={() => setQuickAddOpen(false)}
      title="Quick Log"
      subtitle={`Logging for ${todayKey} (${tz})`}
    >
      <div className="flex flex-wrap gap-1 border-b border-[var(--border)] pb-3 mb-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError(null);
            }}
            className={`px-3 py-1.5 rounded-[4px] font-mono-ui text-xs border cursor-pointer ${
              tab === t.id
                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text-1)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mb-4 border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-1)]">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="mb-4 border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-1)]">
          {success}
        </div>
      ) : null}

      {tab === "water" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[150, 250, 500].map((ml) => (
              <Button key={ml} type="button" onClick={() => handleSaveWater(ml)} disabled={busy}>
                +{ml} ml
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel>Custom (ml)</FieldLabel>
              <Input type="number" value={waterMl} onChange={(e) => setWaterMl(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Beverage</FieldLabel>
              <Select
                value={bevType}
                onChange={(e) => {
                  const val = e.target.value as typeof bevType;
                  setBevType(val);
                  if (val === "coffee") setCaffeineMg("95");
                  else if (val === "tea") setCaffeineMg("40");
                  else setCaffeineMg("0");
                }}
              >
                <option value="water">Water</option>
                <option value="coffee">Coffee</option>
                <option value="tea">Tea</option>
                <option value="electrolytes">Electrolytes</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Caffeine (mg)</FieldLabel>
              <Input
                type="number"
                value={caffeineMg}
                onChange={(e) => setCaffeineMg(e.target.value)}
              />
            </div>
          </div>
          <Button type="button" variant="primary" onClick={() => handleSaveWater()} disabled={busy}>
            Save Hydration
          </Button>
        </div>
      ) : null}

      {tab === "mood" ? (
        <form onSubmit={handleSaveMood} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Mood</FieldLabel>
              <Select value={moodLabel} onChange={(e) => setMoodLabel(e.target.value)}>
                {[
                  "happy",
                  "calm",
                  "neutral",
                  "motivated",
                  "tired",
                  "anxious",
                  "stressed",
                  "sad",
                  "frustrated",
                  "other",
                ].map((m) => (
                  <option key={m} value={m}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Mood Intensity (1-10)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={10}
                value={moodIntensity}
                onChange={(e) => setMoodIntensity(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Energy (1-10)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={10}
                value={energyLevel}
                onChange={(e) => setEnergyLevel(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Stress (1-10)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={10}
                value={stressLevel}
                onChange={(e) => setStressLevel(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Context (optional)</FieldLabel>
            <Input
              placeholder="Brief note..."
              value={moodNotes}
              onChange={(e) => setMoodNotes(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy}>
            Save Check-In
          </Button>
        </form>
      ) : null}

      {tab === "meal" ? (
        <form onSubmit={handleSaveMeal} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={mealCategory}
                onChange={(e) => setMealCategory(e.target.value as typeof mealCategory)}
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snacks">Snacks</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Food Name</FieldLabel>
              <Input
                required
                placeholder="e.g. Grilled salmon"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div>
              <FieldLabel>kcal</FieldLabel>
              <Input
                type="number"
                required
                value={foodCalories}
                onChange={(e) => setFoodCalories(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Protein (g)</FieldLabel>
              <Input
                type="number"
                value={foodProtein}
                onChange={(e) => setFoodProtein(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Carbs (g)</FieldLabel>
              <Input type="number" value={foodCarbs} onChange={(e) => setFoodCarbs(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Fat (g)</FieldLabel>
              <Input type="number" value={foodFat} onChange={(e) => setFoodFat(e.target.value)} />
            </div>
          </div>
          <Button type="submit" variant="primary" disabled={busy}>
            Save Meal
          </Button>
        </form>
      ) : null}

      {tab === "sleep" ? (
        <form onSubmit={handleSaveSleep} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Bedtime</FieldLabel>
              <Input
                type="datetime-local"
                required
                value={bedtimeLocal}
                onChange={(e) => setBedtimeLocal(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Wake-up</FieldLabel>
              <Input
                type="datetime-local"
                required
                value={wakeLocal}
                onChange={(e) => setWakeLocal(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Sleep Quality (1-10)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={10}
              value={sleepQuality}
              onChange={(e) => setSleepQuality(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy}>
            Save Sleep
          </Button>
        </form>
      ) : null}

      {tab === "activity" ? (
        <form onSubmit={handleSaveActivity} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <FieldLabel>Activity</FieldLabel>
              <Select value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                <option value="walking">Walking</option>
                <option value="running">Running</option>
                <option value="cycling">Cycling</option>
                <option value="gym">Gym</option>
                <option value="strength_training">Strength Training</option>
                <option value="yoga">Yoga</option>
                <option value="swimming">Swimming</option>
                <option value="sports">Sports</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Duration (min)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Steps (optional)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={stepsCount}
                onChange={(e) => setStepsCount(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" variant="primary" disabled={busy}>
            Save Activity
          </Button>
        </form>
      ) : null}

      {tab === "nl" ? (
        <div className="space-y-4">
          <div>
            <FieldLabel>Describe what you did</FieldLabel>
            <Textarea
              rows={3}
              placeholder='e.g. "I slept at 11:30 PM and woke up at 7 AM" or "I had two eggs, two slices of toast and a glass of milk for breakfast"'
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={handleParseNl} disabled={busy}>
              <Sparkles className="w-3.5 h-3.5" />
              Parse with Gemini
            </Button>
          </div>
          {nlPreview ? (
            <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-2)]">
                  Parsed {nlPreview.kind} — Review before saving
                </span>
              </div>
              <p className="text-sm text-[var(--text-1)]">{nlPreview.summary}</p>
              <pre className="text-[11px] font-mono-ui text-[var(--text-2)] overflow-x-auto bg-[var(--bg)] p-2.5 border border-[var(--border)]">
                {JSON.stringify(nlPreview.data, null, 2)}
              </pre>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setNlPreview(null)}>
                  Discard
                </Button>
                <Button type="button" variant="primary" onClick={handleConfirmNl} disabled={busy}>
                  Confirm &amp; Save
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
