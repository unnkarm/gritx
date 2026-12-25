import { deleteById, findMany, insertOne, toNum, updateById } from "@/lib/db/repo";
import type { EnergyLog, JournalEntry, MoodLabel, MoodLog, StressLog } from "@/types/grit";

function mapMood(row: Record<string, unknown>): MoodLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    logged_at: String(row.logged_at),
    mood_label: row.mood_label as MoodLabel,
    custom_label: row.custom_label ? String(row.custom_label) : null,
    intensity: toNum(row.intensity, 5),
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapEnergy(row: Record<string, unknown>): EnergyLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    logged_at: String(row.logged_at),
    level: toNum(row.level, 5),
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapStress(row: Record<string, unknown>): StressLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    logged_at: String(row.logged_at),
    level: toNum(row.level, 5),
    explanation: row.explanation ? String(row.explanation) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapJournal(row: Record<string, unknown>): JournalEntry {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    entry_date: String(row.entry_date),
    logged_at: String(row.logged_at),
    title: row.title ? String(row.title) : null,
    content: String(row.content),
    mood_label: row.mood_label ? String(row.mood_label) : null,
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listMindData(
  userId: string,
  opts: { startDate?: string; endDate?: string; search?: string } = {}
) {
  const [moodRows, energyRows, stressRows, journalRows] = await Promise.all([
    findMany<Record<string, unknown>>("mood_logs", userId, {
      gte: opts.startDate ? { log_date: opts.startDate } : undefined,
      lte: opts.endDate ? { log_date: opts.endDate } : undefined,
      orderBy: [{ column: "log_date", ascending: false }, { column: "logged_at", ascending: false }],
    }),
    findMany<Record<string, unknown>>("energy_logs", userId, {
      gte: opts.startDate ? { log_date: opts.startDate } : undefined,
      lte: opts.endDate ? { log_date: opts.endDate } : undefined,
      orderBy: [{ column: "log_date", ascending: false }, { column: "logged_at", ascending: false }],
    }),
    findMany<Record<string, unknown>>("stress_logs", userId, {
      gte: opts.startDate ? { log_date: opts.startDate } : undefined,
      lte: opts.endDate ? { log_date: opts.endDate } : undefined,
      orderBy: [{ column: "log_date", ascending: false }, { column: "logged_at", ascending: false }],
    }),
    findMany<Record<string, unknown>>("journal_entries", userId, {
      gte: opts.startDate ? { entry_date: opts.startDate } : undefined,
      lte: opts.endDate ? { entry_date: opts.endDate } : undefined,
      orderBy: [{ column: "entry_date", ascending: false }, { column: "logged_at", ascending: false }],
    }),
  ]);

  let journal = journalRows.map(mapJournal);
  if (opts.search?.trim()) {
    const q = opts.search.trim().toLowerCase();
    journal = journal.filter(
      (j) =>
        j.content.toLowerCase().includes(q) ||
        (j.title ?? "").toLowerCase().includes(q) ||
        j.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return {
    moods: moodRows.map(mapMood),
    energy: energyRows.map(mapEnergy),
    stress: stressRows.map(mapStress),
    journal,
  };
}

export async function createMoodLog(
  userId: string,
  input: {
    log_date: string;
    logged_at?: string;
    mood_label: MoodLabel;
    custom_label?: string | null;
    intensity: number;
    notes?: string | null;
    is_demo?: boolean;
  }
) {
  const row = await insertOne<Record<string, unknown>>("mood_logs", userId, {
    log_date: input.log_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    mood_label: input.mood_label,
    custom_label: input.custom_label ?? null,
    intensity: input.intensity,
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapMood(row);
}

export async function createEnergyLog(
  userId: string,
  input: { log_date: string; logged_at?: string; level: number; notes?: string | null; is_demo?: boolean }
) {
  const row = await insertOne<Record<string, unknown>>("energy_logs", userId, {
    log_date: input.log_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    level: input.level,
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapEnergy(row);
}

export async function createStressLog(
  userId: string,
  input: {
    log_date: string;
    logged_at?: string;
    level: number;
    explanation?: string | null;
    is_demo?: boolean;
  }
) {
  const row = await insertOne<Record<string, unknown>>("stress_logs", userId, {
    log_date: input.log_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    level: input.level,
    explanation: input.explanation ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapStress(row);
}

export async function createJournalEntry(
  userId: string,
  input: {
    entry_date: string;
    logged_at?: string;
    title?: string | null;
    content: string;
    mood_label?: string | null;
    tags?: string[];
    is_demo?: boolean;
  }
) {
  const row = await insertOne<Record<string, unknown>>("journal_entries", userId, {
    entry_date: input.entry_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    title: input.title ?? null,
    content: input.content,
    mood_label: input.mood_label ?? null,
    tags: input.tags ?? [],
    is_demo: input.is_demo ?? false,
  });
  return mapJournal(row);
}

export async function updateJournalEntry(
  userId: string,
  id: string,
  input: Partial<{
    entry_date: string;
    title: string | null;
    content: string;
    mood_label: string | null;
    tags: string[];
  }>
) {
  const row = await updateById<Record<string, unknown>>("journal_entries", userId, id, input);
  return row ? mapJournal(row) : null;
}

export async function deleteMoodLog(userId: string, id: string) {
  return deleteById("mood_logs", userId, id);
}
export async function deleteEnergyLog(userId: string, id: string) {
  return deleteById("energy_logs", userId, id);
}
export async function deleteStressLog(userId: string, id: string) {
  return deleteById("stress_logs", userId, id);
}
export async function deleteJournalEntry(userId: string, id: string) {
  return deleteById("journal_entries", userId, id);
}
