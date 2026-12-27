"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
  SectionHeading,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { MonochromeBarChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import {
  addDaysToDateKey,
  formatLocalizedDate,
  formatNumber,
  getDateKeyInTimezone,
  getTimeInTimezone,
  toDateTimeLocalValue,
} from "@/lib/utils/dates";
import { formatDistance, toStorageDistanceKm } from "@/lib/utils/units";
import type { ActivityIntensity, ActivityRecord, ActivityType } from "@/types/grit";

const ACTIVITY_TYPES: Array<{ value: ActivityType; label: string }> = [
  { value: "walking", label: "Walking" },
  { value: "running", label: "Running" },
  { value: "cycling", label: "Cycling" },
  { value: "gym", label: "Gym" },
  { value: "strength_training", label: "Strength Training" },
  { value: "yoga", label: "Yoga" },
  { value: "swimming", label: "Swimming" },
  { value: "sports", label: "Sports" },
  { value: "other", label: "Other" },
];

export function ActivityModule({ initialRecords }: { initialRecords: ActivityRecord[] }) {
  const { preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);
  const unitSystem = preferences.unit_system;

  const [records, setRecords] = useState<ActivityRecord[]>(initialRecords);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form
  const [activityDate, setActivityDate] = useState(todayKey);
  const [startTimeLocal, setStartTimeLocal] = useState(`${todayKey}T17:00`);
  const [activityType, setActivityType] = useState<ActivityType>("running");
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("40");
  const [distanceInput, setDistanceInput] = useState("");
  const [steps, setSteps] = useState("");
  const [caloriesBurned, setCaloriesBurned] = useState("");
  const [intensity, setIntensity] = useState<ActivityIntensity>("moderate");
  const [notes, setNotes] = useState("");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/activity");
    if (res.ok) setRecords((await res.json()).records);
  }, []);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  const openNew = () => {
    setEditing(null);
    setActivityDate(todayKey);
    setStartTimeLocal(`${todayKey}T17:00`);
    setActivityType("running");
    setTitle("");
    setDuration("40");
    setDistanceInput("");
    setSteps("");
    setCaloriesBurned("");
    setIntensity("moderate");
    setNotes("");
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (rec: ActivityRecord) => {
    setEditing(rec);
    setActivityDate(rec.activity_date);
    setStartTimeLocal(toDateTimeLocalValue(rec.start_time));
    setActivityType(rec.activity_type);
    setTitle(rec.title ?? "");
    setDuration(String(rec.duration_minutes));
    setDistanceInput(
      rec.distance_km !== null
        ? unitSystem === "imperial"
          ? (rec.distance_km * 0.621371).toFixed(2)
          : String(rec.distance_km)
        : ""
    );
    setSteps(rec.steps !== null ? String(rec.steps) : "");
    setCaloriesBurned(rec.calories_burned !== null ? String(rec.calories_burned) : "");
    setIntensity(rec.intensity);
    setNotes(rec.notes ?? "");
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const distKm = distanceInput
        ? toStorageDistanceKm(Number(distanceInput), unitSystem === "imperial" ? "mi" : "km")
        : null;
      const payload = {
        activity_date: activityDate,
        start_time: new Date(startTimeLocal).toISOString(),
        activity_type: activityType,
        title: title.trim() || null,
        duration_minutes: Number(duration) || 0,
        distance_km: distKm,
        steps: steps ? Number(steps) : null,
        calories_burned: caloriesBurned ? Number(caloriesBurned) : null,
        intensity,
        notes: notes.trim() || null,
      };
      const res = await fetch(editing ? `/api/activity/${editing.id}` : "/api/activity", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save activity.");
      setModalOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await fetch(`/api/activity/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const last7Start = addDaysToDateKey(todayKey, -6);
  const weekRecords = useMemo(
    () => records.filter((r) => r.activity_date >= last7Start && r.activity_date <= todayKey),
    [records, last7Start, todayKey]
  );

  const todaySteps = useMemo(
    () =>
      records
        .filter((r) => r.activity_date === todayKey)
        .reduce((s, r) => s + (r.steps ?? 0), 0),
    [records, todayKey]
  );

  const weekDuration = useMemo(
    () => weekRecords.reduce((s, r) => s + r.duration_minutes, 0),
    [weekRecords]
  );
  const weekDistance = useMemo(
    () => weekRecords.reduce((s, r) => s + (r.distance_km ?? 0), 0),
    [weekRecords]
  );

  const chartData = useMemo(() => {
    const out: Array<{ date: string; minutes: number; steps: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysToDateKey(todayKey, -i);
      const dayRecs = records.filter((r) => r.activity_date === d);
      out.push({
        date: d.slice(5),
        minutes: dayRecs.reduce((s, r) => s + r.duration_minutes, 0),
        steps: dayRecs.reduce((s, r) => s + (r.steps ?? 0), 0),
      });
    }
    return out;
  }, [records, todayKey]);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Activity"
        subtitle="Workouts, movement, daily steps, and distance. Manual entry now with source fields prepared for Apple Health and Health Connect."
        action={
          <Button variant="primary" onClick={openNew}>
            <Plus className="w-3.5 h-3.5" />
            Log Activity
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Today&apos;s Steps
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {todaySteps > 0 ? formatNumber(todaySteps, preferences.regional_format) : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            7-Day Duration
          </div>
          <div className="font-mono-ui text-2xl mt-2">{weekDuration} min</div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            7-Day Workouts
          </div>
          <div className="font-mono-ui text-2xl mt-2">{weekRecords.length}</div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            7-Day Distance
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {weekDistance > 0 ? formatDistance(weekDistance, unitSystem) : "—"}
          </div>
        </Surface>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-5 space-y-3">
          <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
            7-Day Exercise Duration (min)
          </div>
          <MonochromeBarChart
            data={chartData}
            xKey="date"
            yKey="minutes"
            name="Duration"
            unit=" min"
          />
        </Surface>
        <Surface className="p-5 space-y-3">
          <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
            7-Day Steps
          </div>
          <MonochromeBarChart data={chartData} xKey="date" yKey="steps" name="Steps" />
        </Surface>
      </div>

      <Surface className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="font-display text-lg font-light">Activity History</h3>
          <span
            lang={preferences.regional_format}
            dir="auto"
            className="font-mono-ui text-xs text-[var(--text-muted)]"
          >
            {records.length} sessions
          </span>
        </div>

        {records.length === 0 ? (
          <EmptyState
            title="No activities logged yet"
            description="Record walks, runs, strength sessions, yoga, or daily step totals."
            action={
              <Button variant="primary" size="sm" onClick={openNew}>
                Log First Session
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-ui text-xs text-[var(--text-muted)]">
                      {formatLocalizedDate(rec.activity_date, tz, preferences.regional_format)} ·{" "}
                      {getTimeInTimezone(rec.start_time, tz, preferences.regional_format)}
                    </span>
                    <span className="text-sm font-medium text-[var(--text-1)]">
                      {rec.title || rec.activity_type.replace("_", " ")}
                    </span>
                    <Badge>{rec.activity_type.replace("_", " ")}</Badge>
                    <Badge>{rec.intensity}</Badge>
                  </div>
                  <div className="font-mono-ui text-xs text-[var(--text-2)]">
                    {rec.duration_minutes} min
                    {rec.distance_km !== null
                      ? ` · ${formatDistance(rec.distance_km, unitSystem)}`
                      : ""}
                    {rec.steps !== null
                      ? ` · ${formatNumber(rec.steps, preferences.regional_format)} steps`
                      : ""}
                    {rec.calories_burned !== null ? ` · ${rec.calories_burned} kcal` : ""}
                  </div>
                  {rec.notes ? <p className="text-xs text-[var(--text-2)]">{rec.notes}</p> : null}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(rec)}>
                    <Pencil className="w-3 h-3" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(rec)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Activity" : "Log Activity"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Activity Type</FieldLabel>
              <Select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Title (optional)</FieldLabel>
              <Input
                placeholder="e.g. Morning Tempo Run"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Date</FieldLabel>
              <Input
                type="date"
                required
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Start Time</FieldLabel>
              <Input
                type="datetime-local"
                required
                value={startTimeLocal}
                onChange={(e) => setStartTimeLocal(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Duration (min)</FieldLabel>
              <Input
                type="number"
                min={0}
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Intensity</FieldLabel>
              <Select
                value={intensity}
                onChange={(e) => setIntensity(e.target.value as ActivityIntensity)}
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="vigorous">Vigorous</option>
                <option value="max">Max</option>
              </Select>
            </div>
            <div>
              <FieldLabel>
                Distance ({unitSystem === "imperial" ? "mi" : "km"}, optional)
              </FieldLabel>
              <Input
                type="number"
                step="0.01"
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Steps (optional)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Calories Burned (if measured)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Notes</FieldLabel>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving..." : editing ? "Update" : "Save Activity"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete activity"
        message={`Delete this ${deleteTarget?.activity_type.replace("_", " ")} entry from ${deleteTarget?.activity_date}?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={busy}
      />
    </div>
  );
}
