"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { MonochromeBarChart, MonochromeLineChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";
import type { EnergyLog, JournalEntry, MoodLabel, MoodLog, StressLog } from "@/types/grit";

const MOOD_LABELS: MoodLabel[] = [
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
];

export function MindModule({
  initialData,
}: {
  initialData: {
    moods: MoodLog[];
    energy: EnergyLog[];
    stress: StressLog[];
    journal: JournalEntry[];
  };
}) {
  const { preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  // Check-in form
  const [checkDate, setCheckDate] = useState(todayKey);
  const [moodLabel, setMoodLabel] = useState<MoodLabel>("calm");
  const [customMood, setCustomMood] = useState("");
  const [moodIntensity, setMoodIntensity] = useState("7");
  const [energyLevel, setEnergyLevel] = useState("7");
  const [stressLevel, setStressLevel] = useState("4");
  const [stressNote, setStressNote] = useState("");

  // Journal modal
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [editingJournal, setEditingJournal] = useState<JournalEntry | null>(null);
  const [jDate, setJDate] = useState(todayKey);
  const [jTitle, setJTitle] = useState("");
  const [jContent, setJContent] = useState("");
  const [jMood, setJMood] = useState<string>("calm");
  const [jTags, setJTags] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "mood" | "energy" | "stress" | "journal";
    id: string;
    label: string;
  } | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/mind?search=${encodeURIComponent(search)}`);
    if (res.ok) setData(await res.json());
  }, [search]);

  useEffect(() => {
    const t = setTimeout(() => refresh(), 200);
    return () => clearTimeout(t);
  }, [refresh]);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await Promise.all([
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "mood",
            data: {
              log_date: checkDate,
              mood_label: moodLabel,
              custom_label: moodLabel === "other" ? customMood.trim() || null : null,
              intensity: Number(moodIntensity),
            },
          }),
        }),
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "energy",
            data: { log_date: checkDate, level: Number(energyLevel) },
          }),
        }),
        fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "stress",
            data: {
              log_date: checkDate,
              level: Number(stressLevel),
              explanation: stressNote.trim() || null,
            },
          }),
        }),
      ]);
      setStressNote("");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const openNewJournal = () => {
    setEditingJournal(null);
    setJDate(todayKey);
    setJTitle("");
    setJContent("");
    setJMood("calm");
    setJTags("");
    setJournalModalOpen(true);
  };

  const openEditJournal = (entry: JournalEntry) => {
    setEditingJournal(entry);
    setJDate(entry.entry_date);
    setJTitle(entry.title ?? "");
    setJContent(entry.content);
    setJMood(entry.mood_label ?? "calm");
    setJTags(entry.tags.join(", "));
    setJournalModalOpen(true);
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        entry_date: jDate,
        title: jTitle.trim() || null,
        content: jContent.trim(),
        mood_label: jMood || null,
        tags: jTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      };

      if (editingJournal) {
        await fetch(`/api/mind/journal/${editingJournal.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch("/api/mind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "journal", data: payload }),
        });
      }
      setJournalModalOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await fetch(`/api/mind/${deleteTarget.kind}/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const trendChartData = useMemo(() => {
    const rows: Array<{
      date: string;
      mood: number | null;
      energy: number | null;
      stress: number | null;
    }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDaysToDateKey(todayKey, -i);
      const m = data.moods.find((x) => x.log_date === d);
      const e = data.energy.find((x) => x.log_date === d);
      const s = data.stress.find((x) => x.log_date === d);
      rows.push({
        date: d.slice(5),
        mood: m ? m.intensity : null,
        energy: e ? e.level : null,
        stress: s ? s.level : null,
      });
    }
    return rows;
  }, [data, todayKey]);

  const moodDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    const cutoff = addDaysToDateKey(todayKey, -6);
    for (const m of data.moods) {
      if (m.log_date >= cutoff) {
        counts.set(m.mood_label, (counts.get(m.mood_label) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([mood, count]) => ({ mood, count }));
  }, [data.moods, todayKey]);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Mind"
        subtitle="A private, non-judgmental space for mood, energy, stress, and personal reflection. GRIT never infers clinical diagnoses."
        action={
          <Button variant="primary" onClick={openNewJournal}>
            <Plus className="w-3.5 h-3.5" />
            New Journal Entry
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Check-in Form */}
        <Surface className="lg:col-span-5 p-5 space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">Mood, Energy &amp; Stress Check-in</h3>
          </div>
          <form onSubmit={handleSaveCheckIn} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Date</FieldLabel>
                <Input
                  type="date"
                  value={checkDate}
                  onChange={(e) => setCheckDate(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>Mood</FieldLabel>
                <Select
                  value={moodLabel}
                  onChange={(e) => setMoodLabel(e.target.value as MoodLabel)}
                >
                  {MOOD_LABELS.map((m) => (
                    <option key={m} value={m}>
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {moodLabel === "other" ? (
              <div>
                <FieldLabel>Custom Mood Label</FieldLabel>
                <Input
                  placeholder="Describe your mood"
                  value={customMood}
                  onChange={(e) => setCustomMood(e.target.value)}
                />
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <FieldLabel>Mood (1-10)</FieldLabel>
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
              <FieldLabel>Stress Context (optional)</FieldLabel>
              <Input
                placeholder="What is contributing to your stress level?"
                value={stressNote}
                onChange={(e) => setStressNote(e.target.value)}
              />
            </div>

            <Button type="submit" variant="primary" disabled={busy} className="w-full">
              {busy ? "Recording..." : "Save Check-in"}
            </Button>
          </form>
        </Surface>

        {/* Trends */}
        <div className="lg:col-span-7 space-y-6">
          <Surface className="p-5 space-y-3">
            <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
              14-Day Mood, Energy &amp; Stress (1–10)
            </div>
            <MonochromeLineChart
              data={trendChartData}
              xKey="date"
              series={[
                { key: "mood", name: "Mood" },
                { key: "energy", name: "Energy", dashed: true },
                { key: "stress", name: "Stress", muted: true },
              ]}
            />
          </Surface>

          {moodDistribution.length > 0 ? (
            <Surface className="p-5 space-y-3">
              <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
                7-Day Mood Distribution
              </div>
              <MonochromeBarChart
                data={moodDistribution}
                xKey="mood"
                yKey="count"
                name="Check-ins"
                height={170}
              />
            </Surface>
          ) : null}
        </div>
      </div>

      {/* Private Journal */}
      <Surface className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="font-display text-xl font-light">Private Journal</h3>
            <p className="text-xs text-[var(--text-2)]">
              Stored privately. Excluded from AI queries unless explicitly permitted in Settings.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-muted)]" />
            <Input
              className="pl-8"
              placeholder="Search entries or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {data.journal.length === 0 ? (
          <EmptyState
            title="No journal entries yet"
            description="Write freely about your day, thoughts, or observations. Searchable by text and tags."
            action={
              <Button variant="primary" size="sm" onClick={openNewJournal}>
                Write Entry
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {data.journal.map((entry) => (
              <div
                key={entry.id}
                className="border border-[var(--border)] rounded-[4px] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-ui text-xs text-[var(--text-muted)]">
                      {entry.entry_date}
                    </span>
                    {entry.title ? (
                      <h4 className="font-display text-lg font-light text-[var(--text-1)]">
                        {entry.title}
                      </h4>
                    ) : null}
                    {entry.mood_label ? <Badge>{entry.mood_label}</Badge> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openEditJournal(entry)}>
                      <Pencil className="w-3 h-3" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setDeleteTarget({
                          kind: "journal",
                          id: entry.id,
                          label: entry.title || entry.entry_date,
                        })
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                <p className="font-serif-editorial text-sm text-[var(--text-1)] whitespace-pre-wrap leading-relaxed">
                  {entry.content}
                </p>
                {entry.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {entry.tags.map((tag) => (
                      <Badge key={tag}>#{tag}</Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Surface>

      {/* Recent Check-ins Log */}
      {data.moods.length > 0 ? (
        <Surface className="p-5 space-y-3">
          <h3 className="font-display text-lg font-light border-b border-[var(--border)] pb-2">
            Recent Mood Check-ins
          </h3>
          <div className="divide-y divide-[var(--border)]">
            {data.moods.slice(0, 12).map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono-ui text-[var(--text-muted)]">{m.log_date}</span>
                  <span className="text-[var(--text-1)] font-medium capitalize">
                    {m.custom_label || m.mood_label}
                  </span>
                  <Badge>{m.intensity}/10</Badge>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setDeleteTarget({ kind: "mood", id: m.id, label: `${m.mood_label} (${m.log_date})` })
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </Surface>
      ) : null}

      <Modal
        open={journalModalOpen}
        onClose={() => setJournalModalOpen(false)}
        title={editingJournal ? "Edit Journal Entry" : "New Journal Entry"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveJournal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Date</FieldLabel>
              <Input type="date" value={jDate} onChange={(e) => setJDate(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Associated Mood</FieldLabel>
              <Select value={jMood} onChange={(e) => setJMood(e.target.value)}>
                {MOOD_LABELS.map((m) => (
                  <option key={m} value={m}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel>Title (optional)</FieldLabel>
            <Input
              placeholder="Headline or theme..."
              value={jTitle}
              onChange={(e) => setJTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel>Entry</FieldLabel>
            <Textarea
              rows={7}
              required
              className="font-serif-editorial text-sm leading-relaxed"
              placeholder="Write privately..."
              value={jContent}
              onChange={(e) => setJContent(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel hint="Comma separated">Tags</FieldLabel>
            <Input
              placeholder="e.g. sleep, focus, training"
              value={jTags}
              onChange={(e) => setJTags(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setJournalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving..." : "Save Entry"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete record"
        message={`Delete "${deleteTarget?.label}"? This cannot be undone.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={busy}
      />
    </div>
  );
}
