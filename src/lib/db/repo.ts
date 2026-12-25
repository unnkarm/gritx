import { isSupabaseConfigured } from "./config";
import { getPgExecutor } from "./pg-client";
import { createSupabaseServerClient } from "./supabase-server";

export interface QueryFilter {
  eq?: Record<string, unknown>;
  gte?: Record<string, unknown>;
  lte?: Record<string, unknown>;
  in?: Record<string, unknown[]>;
  ilike?: Record<string, string>;
  orderBy?: Array<{ column: string; ascending?: boolean }>;
  limit?: number;
}

const VALID_IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function assertIdentifier(name: string): string {
  if (!VALID_IDENTIFIER.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return name;
}

function normalizeRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) {
      // Preserve DATE columns as YYYY-MM-DD when time is midnight UTC and column ends in _date or is week_start/week_end/date_of_birth
      if (
        k.endsWith("_date") ||
        k === "date_of_birth" ||
        k === "week_start" ||
        k === "week_end" ||
        k === "period_start" ||
        k === "period_end"
      ) {
        out[k] = v.toISOString().slice(0, 10);
      } else {
        out[k] = v.toISOString();
      }
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export function toNum(val: unknown, fallback = 0): number {
  if (val === null || val === undefined || val === "") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function toNullableNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function findMany<T = Record<string, unknown>>(
  table: string,
  userId: string | null,
  filter: QueryFilter = {}
): Promise<T[]> {
  assertIdentifier(table);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let q = supabase.from(table).select("*");
    if (userId !== null) {
      q = q.eq("user_id", userId);
    }
    if (filter.eq) {
      for (const [k, v] of Object.entries(filter.eq)) {
        if (v === null) q = q.is(k, null);
        else q = q.eq(k, v);
      }
    }
    if (filter.gte) {
      for (const [k, v] of Object.entries(filter.gte)) {
        q = q.gte(k, v);
      }
    }
    if (filter.lte) {
      for (const [k, v] of Object.entries(filter.lte)) {
        q = q.lte(k, v);
      }
    }
    if (filter.in) {
      for (const [k, v] of Object.entries(filter.in)) {
        if (v.length === 0) return [];
        q = q.in(k, v);
      }
    }
    if (filter.ilike) {
      for (const [k, v] of Object.entries(filter.ilike)) {
        q = q.ilike(k, `%${v}%`);
      }
    }
    if (filter.orderBy) {
      for (const o of filter.orderBy) {
        q = q.order(o.column, { ascending: o.ascending ?? true });
      }
    }
    if (filter.limit) {
      q = q.limit(filter.limit);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeRow<T>(r as Record<string, unknown>));
  }

  const exec = await getPgExecutor();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (userId !== null) {
    params.push(userId);
    clauses.push(`user_id = $${params.length}`);
  }
  if (filter.eq) {
    for (const [k, v] of Object.entries(filter.eq)) {
      const col = assertIdentifier(k);
      if (v === null) {
        clauses.push(`${col} IS NULL`);
      } else {
        params.push(v);
        clauses.push(`${col} = $${params.length}`);
      }
    }
  }
  if (filter.gte) {
    for (const [k, v] of Object.entries(filter.gte)) {
      const col = assertIdentifier(k);
      params.push(v);
      clauses.push(`${col} >= $${params.length}`);
    }
  }
  if (filter.lte) {
    for (const [k, v] of Object.entries(filter.lte)) {
      const col = assertIdentifier(k);
      params.push(v);
      clauses.push(`${col} <= $${params.length}`);
    }
  }
  if (filter.in) {
    for (const [k, v] of Object.entries(filter.in)) {
      const col = assertIdentifier(k);
      if (v.length === 0) {
        clauses.push("FALSE");
      } else {
        params.push(v);
        clauses.push(`${col} = ANY($${params.length})`);
      }
    }
  }
  if (filter.ilike) {
    for (const [k, v] of Object.entries(filter.ilike)) {
      const col = assertIdentifier(k);
      params.push(`%${v}%`);
      clauses.push(`${col} ILIKE $${params.length}`);
    }
  }

  let sql = `SELECT * FROM ${table}`;
  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(" AND ")}`;
  }
  if (filter.orderBy && filter.orderBy.length > 0) {
    const orderCols = filter.orderBy
      .map((o) => `${assertIdentifier(o.column)} ${o.ascending === false ? "DESC" : "ASC"}`)
      .join(", ");
    sql += ` ORDER BY ${orderCols}`;
  }
  if (filter.limit) {
    params.push(filter.limit);
    sql += ` LIMIT $${params.length}`;
  }

  const { rows } = await exec.query<Record<string, unknown>>(sql, params);
  return rows.map((r) => normalizeRow<T>(r));
}

export async function findById<T = Record<string, unknown>>(
  table: string,
  userId: string,
  id: string
): Promise<T | null> {
  const rows = await findMany<T>(table, userId, { eq: { id }, limit: 1 });
  return rows[0] ?? null;
}

export async function findOne<T = Record<string, unknown>>(
  table: string,
  userId: string,
  eq: Record<string, unknown> = {}
): Promise<T | null> {
  const rows = await findMany<T>(table, userId, { eq, limit: 1 });
  return rows[0] ?? null;
}

function serializePgParam(v: unknown): unknown {
  if (v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
    return JSON.stringify(v);
  }
  return v;
}

export async function insertOne<T = Record<string, unknown>>(
  table: string,
  userId: string | null,
  data: Record<string, unknown>
): Promise<T> {
  assertIdentifier(table);
  const payload = userId !== null ? { ...data, user_id: userId } : { ...data };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: row, error } = await supabase.from(table).insert(payload).select("*").single();
    if (error) throw new Error(error.message);
    return normalizeRow<T>(row as Record<string, unknown>);
  }

  const exec = await getPgExecutor();
  const keys = Object.keys(payload).map(assertIdentifier);
  const values = Object.values(payload).map(serializePgParam);
  const placeholders = keys.map((_, idx) => `$${idx + 1}`).join(", ");
  const sql = `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders}) RETURNING *`;
  const { rows } = await exec.query<Record<string, unknown>>(sql, values);
  return normalizeRow<T>(rows[0]);
}

export async function insertMany<T = Record<string, unknown>>(
  table: string,
  userId: string | null,
  items: Array<Record<string, unknown>>
): Promise<T[]> {
  if (items.length === 0) return [];
  assertIdentifier(table);
  const payloads = items.map((d) => (userId !== null ? { ...d, user_id: userId } : { ...d }));

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from(table).insert(payloads).select("*");
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeRow<T>(r as Record<string, unknown>));
  }

  const results: T[] = [];
  for (const p of payloads) {
    results.push(await insertOne<T>(table, null, p));
  }
  return results;
}

export async function updateById<T = Record<string, unknown>>(
  table: string,
  userId: string,
  id: string,
  data: Record<string, unknown>
): Promise<T | null> {
  assertIdentifier(table);
  const updates = { ...data, updated_at: new Date().toISOString() };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: row, error } = await supabase
      .from(table)
      .update(updates)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row ? normalizeRow<T>(row as Record<string, unknown>) : null;
  }

  const exec = await getPgExecutor();
  const entries = Object.entries(updates);
  const setClauses = entries.map(([k], i) => `${assertIdentifier(k)} = $${i + 1}`);
  const params: unknown[] = entries.map(([, v]) => serializePgParam(v));
  params.push(id, userId);
  const sql = `UPDATE ${table} SET ${setClauses.join(", ")} WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`;
  const { rows } = await exec.query<Record<string, unknown>>(sql, params);
  return rows[0] ? normalizeRow<T>(rows[0]) : null;
}

export async function upsertOne<T = Record<string, unknown>>(
  table: string,
  userId: string,
  data: Record<string, unknown>,
  conflictColumns: string[]
): Promise<T> {
  assertIdentifier(table);
  const payload = { ...data, user_id: userId, updated_at: new Date().toISOString() };

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: row, error } = await supabase
      .from(table)
      .upsert(payload, { onConflict: conflictColumns.join(",") })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return normalizeRow<T>(row as Record<string, unknown>);
  }

  const exec = await getPgExecutor();
  const keys = Object.keys(payload).map(assertIdentifier);
  const values = Object.values(payload).map(serializePgParam);
  const placeholders = keys.map((_, idx) => `$${idx + 1}`).join(", ");
  const conflictList = conflictColumns.map(assertIdentifier).join(", ");
  const updateCols = keys
    .filter((k) => !conflictColumns.includes(k) && k !== "id" && k !== "created_at")
    .map((k) => `${k} = EXCLUDED.${k}`)
    .join(", ");

  const sql = `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders}) ON CONFLICT (${conflictList}) DO UPDATE SET ${updateCols} RETURNING *`;
  const { rows } = await exec.query<Record<string, unknown>>(sql, values);
  return normalizeRow<T>(rows[0]);
}

export async function deleteById(table: string, userId: string, id: string): Promise<boolean> {
  assertIdentifier(table);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error, count } = await supabase
      .from(table)
      .delete({ count: "exact" })
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }

  const exec = await getPgExecutor();
  const { rows } = await exec.query<{ id: string }>(
    `DELETE FROM ${table} WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId]
  );
  return rows.length > 0;
}

export async function deleteWhere(
  table: string,
  userId: string,
  eq: Record<string, unknown>
): Promise<number> {
  assertIdentifier(table);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let q = supabase.from(table).delete({ count: "exact" }).eq("user_id", userId);
    for (const [k, v] of Object.entries(eq)) {
      q = q.eq(k, v);
    }
    const { error, count } = await q;
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  const exec = await getPgExecutor();
  const params: unknown[] = [userId];
  const clauses = ["user_id = $1"];
  for (const [k, v] of Object.entries(eq)) {
    const col = assertIdentifier(k);
    params.push(v);
    clauses.push(`${col} = $${params.length}`);
  }
  const { rows } = await exec.query<{ id: string }>(
    `DELETE FROM ${table} WHERE ${clauses.join(" AND ")} RETURNING id`,
    params
  );
  return rows.length;
}
