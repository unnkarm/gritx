"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import { MonochromeLineChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import { getDateKeyInTimezone } from "@/lib/utils/dates";
import { formatWeight, toStorageWeightKg } from "@/lib/utils/units";
import type { BodyMetric, BodyMetricType, RecoveryLog } from "@/types/grit";

const METRIC_OPTIONS: Array<{ type: BodyMetricType; label: string; defaultUnit: string }> = [
  { type: "weight", label: "Weight", defaultUnit: "kg" },
  { type: "resting_heart_rate", label: "Resting Heart Rate", defaultUnit: "bpm" },
  { type: "heart_rate", label: "Heart Rate", defaultUnit: "bpm" },
  { type: "hrv", label: "HRV (rMSSD)", defaultUnit: "ms" },
  { type: "spo2", label: "SpO2", defaultUnit: "%" },
  { type: "blood_pressure", label: "Blood Pressure (Sys / Dia)", defaultUnit: "mmHg" },
  { type: "waist", label: "Waist", defaultUnit: "cm" },
  { type: "chest", label: "Chest", defaultUnit: "cm" },
  { type: "body_fat", label: "Body Fat", defaultUnit: "%" },
  { type: "other", label: "Other", defaultUnit: "unit" },
];

export function RecoveryModule({
  initialBodyMetrics,
  initialRecoveryLogs,
}: {
  initialBodyMetrics: BodyMetric[];
  initialRecoveryLogs: RecoveryLog[];
}) {
  const { preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);
  const unitSystem = preferences.unit_system;

  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>(initialBodyMetrics);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>(initialRecoveryLogs);
  const [busy, setBusy] = useState(false);

  // Body metric modal
  const [metricModalOpen, setMetricModalOpen] = useState(false);
  const [metricDate, setMetricDate] = useState(todayKey);
  const [metricType, setMetricType] = useState<BodyMetricType>("weight");
  const [metricValue, setMetricValue] = useState("");
  const [metricSecondary, setMetricSecondary] = useState("");
  const [metricUnit, setMetricUnit] = useState(unitSystem === "imperial" ? "lb" : "kg");
  const [metricNotes, setMetricNotes] = useState("");

  // Recovery form
  const [recDate, setRecDate] = useState(todayKey);
  const [perceivedRecovery, setPerceivedRecovery] = useState("7");
  const [soreness, setSoreness] = useState("3");
  const [fatigue, setFatigue] = useState("4");
  const [readiness, setReadiness] = useState("7");
  const [recNotes, setRecNotes] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "metric" | "recovery";
    id: string;
    label: string;
  } | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/recovery");
    if (res.ok) {
      const json = await res.json();
      setBodyMetrics(json.bodyMetrics);
      setRecoveryLogs(json.recoveryLogs);
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  const handleTypeChange = (nextType: BodyMetricType) => {
    setMetricType(nextType);
    if (nextType === "weight") {
      setMetricUnit(unitSystem === "imperial" ? "lb" : "kg");
    } else if (nextType === "waist" || nextType === "chest") {
      setMetricUnit(unitSystem === "imperial" ? "in" : "cm");
    } else {
      setMetricUnit(METRIC_OPTIONS.find((m) => m.type === nextType)?.defaultUnit ?? "unit");
    }
  };

  const handleSaveMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      let val = Number(metricValue);
      let unit = metricUnit.trim();
      if (metricType === "weight" && (unit === "lb" || unit === "kg")) {
        val = toStorageWeightKg(val, unit);
        unit = "kg";
      }

      await fetch("/api/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "metric",
          data: {
            metric_date: metricDate,
            metric_type: metricType,
            value: val,
            secondary_value:
              metricType === "blood_pressure" && metricSecondary
                ? Number(metricSecondary)
                : null,
            unit,
            source: "manual",
            notes: metricNotes.trim() || null,
          },
        }),
      });
      setMetricModalOpen(false);
      setMetricValue("");
      setMetricSecondary("");
      setMetricNotes("");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "recovery",
          data: {
            log_date: recDate,
            perceived_recovery: perceivedRecovery ? Number(perceivedRecovery) : null,
            muscle_soreness: soreness ? Number(soreness) : null,
            fatigue: fatigue ? Number(fatigue) : null,
            readiness: readiness ? Number(readiness) : null,
            notes: recNotes.trim() || null,
          },
        }),
      });
      setRecNotes("");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await fetch(`/api/recovery/${deleteTarget.kind}/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const latestByType = useMemo(() => {
    const map = new Map<BodyMetricType, BodyMetric>();
    for (const m of bodyMetrics) {
      if (!map.has(m.metric_type)) map.set(m.metric_type, m);
    }
    return map;
  }, [bodyMetrics]);

  const weightTrend = useMemo(() => {
    return bodyMetrics
      .filter((m) => m.metric_type === "weight")
      .slice(0, 14)
      .reverse()
      .map((m) => ({
        date: m.metric_date.slice(5),
        weight:
          unitSystem === "imperial" ? Number((m.value * 2.20462).toFixed(1)) : m.value,
      }));
  }, [bodyMetrics, unitSystem]);

  const recoveryTrend = useMemo(() => {
    return recoveryLogs
      .slice(0, 14)
      .reverse()
      .map((r) => ({
        date: r.log_date.slice(5),
        readiness: r.readiness,
        recovery: r.perceived_recovery,
        fatigue: r.fatigue,
      }));
  }, [recoveryLogs]);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Recovery &amp; Body"
        subtitle="Record supported body measurements and subjective physical readiness. Observational tracking only; no diagnostic claims."
        action={
          <Button variant="primary" onClick={() => setMetricModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Log Body Metric
          </Button>
        }
      />

      {/* Latest Body Measurements (only supported/logged ones) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Latest Weight
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {latestByType.has("weight")
              ? formatWeight(latestByType.get("weight")!.value, unitSystem)
              : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Resting HR
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {latestByType.has("resting_heart_rate")
              ? `${latestByType.get("resting_heart_rate")!.value} bpm`
              : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            HRV
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {latestByType.has("hrv") ? `${latestByType.get("hrv")!.value} ms` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Readiness
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {recoveryLogs[0]?.readiness !== null && recoveryLogs[0]?.readiness !== undefined
              ? `${recoveryLogs[0].readiness}/10`
              : "—"}
          </div>
        </Surface>
      </div>

      {/* Recovery Check-in + Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-5 space-y-4">
          <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
            Recovery Check-in
          </h3>
          <form onSubmit={handleSaveRecovery} className="space-y-4">
            <div>
              <FieldLabel>Date</FieldLabel>
              <Input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Perceived Recovery (1-10)</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={perceivedRecovery}
                  onChange={(e) => setPerceivedRecovery(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>Physical Readiness (1-10)</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={readiness}
                  onChange={(e) => setReadiness(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>Muscle Soreness (1-10)</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={soreness}
                  onChange={(e) => setSoreness(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>Fatigue (1-10)</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={fatigue}
                  onChange={(e) => setFatigue(e.target.value)}
                />
              </div>
            </div>
            <div>
              <FieldLabel>Notes</FieldLabel>
              <Textarea
                rows={2}
                placeholder="Soreness locations or training readiness notes..."
                value={recNotes}
                onChange={(e) => setRecNotes(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              Save Recovery Log
            </Button>
          </form>
        </Surface>

        <div className="lg:col-span-7 space-y-6">
          {recoveryTrend.length > 0 ? (
            <Surface className="p-5 space-y-3">
              <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
                Readiness, Recovery &amp; Fatigue Trends (1–10)
              </div>
              <MonochromeLineChart
                data={recoveryTrend}
                xKey="date"
                series={[
                  { key: "readiness", name: "Readiness" },
                  { key: "recovery", name: "Recovery", dashed: true },
                  { key: "fatigue", name: "Fatigue", muted: true },
                ]}
              />
            </Surface>
          ) : null}

          {weightTrend.length > 0 ? (
            <Surface className="p-5 space-y-3">
              <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
                Weight Trend ({unitSystem === "imperial" ? "lb" : "kg"})
              </div>
              <MonochromeLineChart
                data={weightTrend}
                xKey="date"
                series={[{ key: "weight", name: "Weight" }]}
                height={180}
              />
            </Surface>
          ) : null}
        </div>
      </div>

      {/* Body Metrics & Recovery Logs History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-5 space-y-4">
          <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
            Body Metrics History
          </h3>
          {bodyMetrics.length === 0 ? (
            <EmptyState
              title="No body metrics logged"
              description="Record weight, resting heart rate, HRV, SpO2, blood pressure, or body measurements."
              action={
                <Button size="sm" variant="primary" onClick={() => setMetricModalOpen(true)}>
                  Log Metric
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {bodyMetrics.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-ui text-[var(--text-muted)]">{m.metric_date}</span>
                      <span className="font-medium capitalize">
                        {m.metric_type.replace(/_/g, " ")}
                      </span>
                      <Badge>{m.source}</Badge>
                    </div>
                    <div className="font-mono-ui text-sm text-[var(--text-1)] mt-0.5">
                      {m.metric_type === "weight"
                        ? formatWeight(m.value, unitSystem)
                        : m.secondary_value !== null
                          ? `${m.value}/${m.secondary_value} ${m.unit}`
                          : `${m.value} ${m.unit}`}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setDeleteTarget({
                        kind: "metric",
                        id: m.id,
                        label: `${m.metric_type} (${m.metric_date})`,
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="p-5 space-y-4">
          <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-3">
            Recovery Logs History
          </h3>
          {recoveryLogs.length === 0 ? (
            <EmptyState
              title="No recovery logs recorded"
              description="Log perceived recovery, soreness, fatigue, and readiness scores."
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {recoveryLogs.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="font-mono-ui text-[var(--text-muted)]">{r.log_date}</div>
                    <div className="font-mono-ui text-[var(--text-1)]">
                      Readiness {r.readiness ?? "—"}/10 · Recovery {r.perceived_recovery ?? "—"}/10
                      · Soreness {r.muscle_soreness ?? "—"}/10 · Fatigue {r.fatigue ?? "—"}/10
                    </div>
                    {r.notes ? <p className="text-[var(--text-2)]">{r.notes}</p> : null}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setDeleteTarget({
                        kind: "recovery",
                        id: r.id,
                        label: `Recovery log (${r.log_date})`,
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>

      <Modal
        open={metricModalOpen}
        onClose={() => setMetricModalOpen(false)}
        title="Log Body Metric"
      >
        <form onSubmit={handleSaveMetric} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Metric</FieldLabel>
              <Select
                value={metricType}
                onChange={(e) => handleTypeChange(e.target.value as BodyMetricType)}
              >
                {METRIC_OPTIONS.map((m) => (
                  <option key={m.type} value={m.type}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Date</FieldLabel>
              <Input
                type="date"
                required
                value={metricDate}
                onChange={(e) => setMetricDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>
                {metricType === "blood_pressure" ? "Systolic" : "Value"}
              </FieldLabel>
              <Input
                type="number"
                step="0.01"
                required
                value={metricValue}
                onChange={(e) => setMetricValue(e.target.value)}
              />
            </div>
            {metricType === "blood_pressure" ? (
              <div>
                <FieldLabel>Diastolic</FieldLabel>
                <Input
                  type="number"
                  step="1"
                  required
                  value={metricSecondary}
                  onChange={(e) => setMetricSecondary(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <FieldLabel>Unit</FieldLabel>
                <Input
                  required
                  value={metricUnit}
                  onChange={(e) => setMetricUnit(e.target.value)}
                />
              </div>
            )}
          </div>
          <div>
            <FieldLabel>Notes</FieldLabel>
            <Input value={metricNotes} onChange={(e) => setMetricNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setMetricModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              Save Metric
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete record"
        message={`Delete ${deleteTarget?.label}?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={busy}
      />
    </div>
  );
}
