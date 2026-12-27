import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { isDirectPostgresConfigured } from "./config";

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

const globalForDb = globalThis as typeof globalThis & {
  __gritPgPool?: Pool;
  __gritPgMigrated?: Promise<void>;
  __gritPglite?: Promise<PGlite>;
};

async function runInitialMigration(exec: SqlExecutor): Promise<void> {
  const migrations = ["0001_initial_schema.sql", "0003_biology_vault_mcp.sql"];

  if (!("exec" in exec)) {
    // In direct PostgreSQL mode, skip DDL when the latest schema table is already applied.
    const check = await exec.query<{ exists: string | null }>(
      "SELECT to_regclass('public.mcp_tokens')::text AS exists"
    );
    if (check.rows[0]?.exists) return;
  }

  for (const filename of migrations) {
    const migrationPath = path.join(process.cwd(), "supabase", "migrations", filename);
    const sql = fs.readFileSync(migrationPath, "utf8");
    if ("exec" in exec && typeof (exec as unknown as PGlite).exec === "function") {
      await (exec as unknown as PGlite).exec(sql);
    } else {
      await exec.query(sql);
    }
  }
}

async function getPgliteInstance(): Promise<PGlite> {
  if (process.env.VERCEL) {
    throw new Error(
      "Database not configured on Vercel. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (plus SUPABASE_SERVICE_ROLE_KEY) in Vercel Project Settings → Environment Variables, then redeploy."
    );
  }

  if (!globalForDb.__gritPglite) {
    globalForDb.__gritPglite = (async () => {
      const dataDir = path.join(process.cwd(), ".grit-data", "pgdata");
      fs.mkdirSync(dataDir, { recursive: true });
      const db = new PGlite(dataDir);
      await db.waitReady;
      await runInitialMigration(db as unknown as SqlExecutor);
      return db;
    })();
  }
  return globalForDb.__gritPglite;
}

export async function getPgExecutor(): Promise<SqlExecutor> {
  if (isDirectPostgresConfigured() && process.env.DATABASE_URL) {
    if (!globalForDb.__gritPgPool) {
      const url = process.env.DATABASE_URL;
      const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
      globalForDb.__gritPgPool = new Pool({
        connectionString: url,
        max: 10,
        ssl: isLocal ? undefined : { rejectUnauthorized: false },
      });
    }
    const pool = globalForDb.__gritPgPool;
    if (!globalForDb.__gritPgMigrated) {
      globalForDb.__gritPgMigrated = runInitialMigration(pool).catch((err) => {
        globalForDb.__gritPgMigrated = undefined;
        throw err;
      });
    }
    await globalForDb.__gritPgMigrated;
    return pool;
  }

  const pglite = await getPgliteInstance();
  return {
    query: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
      const res = await pglite.query<T>(sql, params);
      return { rows: res.rows };
    },
  };
}
