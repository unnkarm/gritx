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
  SectionHeading,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { MonochromeBarChart, MonochromeLineChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import {
  addDaysToDateKey,
  calculateSleepDurationMinutes,
  formatLocalizedDate,
  formatDurationMinutes,
  getDateKeyInTimezone,
  getTimeInTimezone,
  toDateTimeLocalValue,
} from "@/lib/utils/dates";
import { mean, stdDev } from "@/lib/analytics/engine";
import type { SleepRecord } from "@/types/grit";

export function SleepModule({ initialRecords }: { initialRecords: SleepRecord[] }) {
  const { preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const [records, setRecords] = useState<SleepRecord[]>(initialRecords);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SleepRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SleepRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  // Form fields
  const [bedtime, setBedtime] = useState(`${yesterdayKey}T23:00`);
  const [wakeTime, setWakeTime] = useState(`${todayKey}T07:00`);
  const [latency, setLatency] = useState("15");
  const [awakenings, setAwakenings] = useState("0");
  const [quality, setQuality] = useState("7");
  const [freshness, setFreshness] = useState("7");
  const [disturbances, setDisturbances] = useState("");
  const [notes, setNotes] = useState("");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/sleep");
    if (res.ok) {
      const json = await res.json();
      setRecords(json.records);
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  const openNew = () => {
    setEditing(null);
    setBedtime(`${yesterdayKey}T23:00`);
    setWakeTime(`${todayKey}T07:00`);
    setLatency("15");
    setAwakenings("0");
    setQuality("7");
    setFreshness("7");
    setDisturbances("");
    setNotes("");
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (rec: SleepRecord) => {
    setEditing(rec);
    setBedtime(toDateTimeLocalValue(rec.bedtime));
    setWakeTime(toDateTimeLocalValue(rec.wake_time));
    setLatency(rec.sleep_latency_minutes !== null ? String(rec.sleep_latency_minutes) : "");
    setAwakenings(String(rec.awakenings_count));
    setQuality(rec.sleep_quality !== null ? String(rec.sleep_quality) : "");
    setFreshness(rec.morning_freshness !== null ? String(rec.morning_freshness) : "");
    setDisturbances(rec.disturbances.join(", "));
    setNotes(rec.notes ?? "");
    setError(null);
    setModalOpen(true);
  };

  const previewMinutes = useMemo(() => {
    const start = new Date(bedtime);
    const end = new Date(wakeTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    return calculateSleepDurationMinutes(start.toISOString(), end.toISOString());
  }, [bedtime, wakeTime]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        record_date: wakeTime.slice(0, 10),
        bedtime: new Date(bedtime).toISOString(),
        wake_time: new Date(wakeTime).toISOString(),
        sleep_latency_minutes: latency ? Number(latency) : null,
        awakenings_count: Number(awakenings) || 0,
        sleep_quality: quality ? Number(quality) : null,
        morning_freshness: freshness ? Number(freshness) : null,
        disturbances: disturbances
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        notes: notes.trim() || null,
      };
      const res = await fetch(editing ? `/api/sleep/${editing.id}` : "/api/sleep", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save sleep record.");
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
      await fetch(`/api/sleep/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  // Analytics
  const filtered = useMemo(() => {
    return records.slice(0, rangeDays).slice().reverse();
  }, [records, rangeDays]);

  const avgDuration = useMemo(() => {
    const m = mean(filtered.map((r) => r.duration_minutes));
    return m !== null ? Math.round(m) : null;
  }, [filtered]);

  const consistencySd = useMemo(() => {
    const sd = stdDev(filtered.map((r) => r.duration_minutes));
    return sd !== null ? Math.round(sd) : null;
  }, [filtered]);

  const avgQuality = useMemo(() => {
    const qs = filtered.map((r) => r.sleep_quality).filter((q): q is number => q !== null);
    const m = mean(qs);
    return m !== null ? m.toFixed(1) : null;
  }, [filtered]);

  const chartData = useMemo(() => {
    return filtered.map((r) => ({
      date: r.record_date.slice(5),
      hours: Number((r.duration_minutes / 60).toFixed(2)),
      quality: r.sleep_quality,
      freshness: r.morning_freshness,
    }));
  }, [filtered]);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Sleep"
        subtitle="Duration, latency, awakenings, perceived quality, and consistency patterns. Sleep stages are omitted unless imported from a verified wearable."
        action={
          <>
            <div className="flex border border-[var(--border)] rounded-[4px] overflow-hidden">
              {([7, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRangeDays(d)}
                  className={`px-3 py-1.5 font-mono-ui text-xs cursor-pointer ${
                    rangeDays === d
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--text-2)] hover:text-[var(--text-1)]"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
            <Button variant="primary" onClick={openNew}>
              <Plus className="w-3.5 h-3.5" />
              Log Sleep
            </Button>
          </>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Average Duration ({rangeDays}D)
          </div>
          <div className="font-mono-ui text-2xl mt-2">{formatDurationMinutes(avgDuration)}</div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Sleep Consistency (SD)
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {consistencySd !== null ? `±${consistencySd}m` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Average Quality
          </div>
          <div className="font-mono-ui text-2xl mt-2">{avgQuality ? `${avgQuality}/10` : "—"}</div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Nights Recorded
          </div>
          <div className="font-mono-ui text-2xl mt-2">{filtered.length}</div>
        </Surface>
      </div>

      {/* Charts */}
      {chartData.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Surface className="p-5 space-y-3">
            <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
              Sleep Duration (hours)
            </div>
            <MonochromeBarChart
              data={chartData}
              xKey="date"
              yKey="hours"
              name="Duration"
              unit=" h"
            />
          </Surface>
          <Surface className="p-5 space-y-3">
            <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
              Quality &amp; Morning Freshness (1–10)
            </div>
            <MonochromeLineChart
              data={chartData}
              xKey="date"
              series={[
                { key: "quality", name: "Quality" },
                { key: "freshness", name: "Freshness", dashed: true, muted: true },
              ]}
            />
          </Surface>
        </div>
      ) : null}

      {/* History */}
      <Surface className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="font-display text-lg font-light">Sleep History</h3>
          <span className="font-mono-ui text-xs text-[var(--text-muted)]">
            {records.length} records
          </span>
        </div>

        {records.length === 0 ? (
          <EmptyState
            title="No sleep records logged"
            description="Record bedtime, wake-up time, latency, awakenings, and morning freshness to establish your sleep baseline."
            action={
              <Button variant="primary" size="sm" onClick={openNew}>
                Record Sleep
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
                    <span
                      lang={preferences.regional_format}
                      dir="auto"
                      className="font-mono-ui text-sm font-medium text-[var(--text-1)]"
                    >
                      {formatLocalizedDate(
                        rec.record_date,
                        tz,
                        preferences.regional_format
                      )}
                    </span>
                    <Badge>{formatDurationMinutes(rec.duration_minutes)}</Badge>
                    {rec.sleep_quality ? <Badge>Quality {rec.sleep_quality}/10</Badge> : null}
                    {rec.morning_freshness ? (
                      <Badge>Freshness {rec.morning_freshness}/10</Badge>
                    ) : null}
                  </div>
                  <div className="font-mono-ui text-xs text-[var(--text-2)]">
                    {getTimeInTimezone(rec.bedtime, tz, preferences.regional_format)} →{" "}
                    {getTimeInTimezone(rec.wake_time, tz, preferences.regional_format)}
                    {rec.sleep_latency_minutes !== null
                      ? ` · ${rec.sleep_latency_minutes}m latency`
                      : ""}
                    {` · ${rec.awakenings_count} awakenings`}
                  </div>
                  {rec.disturbances.length > 0 ? (
                    <div className="text-xs text-[var(--text-muted)]">
                      Disturbances: {rec.disturbances.join(", ")}
                    </div>
                  ) : null}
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Sleep Record" : "Log Sleep"}
        subtitle={`Calculated duration: ${formatDurationMinutes(previewMinutes)}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error ? (
            <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Bedtime</FieldLabel>
              <Input
                type="datetime-local"
                required
                value={bedtime}
                onChange={(e) => setBedtime(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Wake-up Time</FieldLabel>
              <Input
                type="datetime-local"
                required
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Time to Fall Asleep (min)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={latency}
                onChange={(e) => setLatency(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Nighttime Awakenings</FieldLabel>
              <Input
                type="number"
                min={0}
                value={awakenings}
                onChange={(e) => setAwakenings(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Perceived Quality (1–10)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={10}
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Morning Freshness (1–10)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={10}
                value={freshness}
                onChange={(e) => setFreshness(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel hint="Comma separated">Disturbances (optional)</FieldLabel>
            <Input
              placeholder="e.g. noise, late caffeine, room temperature"
              value={disturbances}
              onChange={(e) => setDisturbances(e.target.value)}
            />
          </div>

          <div>
            <FieldLabel>Notes</FieldLabel>
            <Textarea
              rows={3}
              placeholder="Observations about your sleep..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving..." : editing ? "Update Record" : "Save Sleep"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete sleep record"
        message={`Delete the sleep record for ${deleteTarget?.record_date}? This cannot be undone.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={busy}
      />
    </div>
  );
}
