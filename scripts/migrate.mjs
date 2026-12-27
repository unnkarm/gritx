import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

function loadDotEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

async function main() {
  loadDotEnv();
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: dbUrl,
    ssl: dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1")
      ? undefined
      : { rejectUnauthorized: false },
  });

  try {
    const files = [
      "0001_initial_schema.sql",
      "0002_rls_policies.sql",
      "0003_biology_vault_mcp.sql",
      "0004_rls_biology_vault_mcp.sql",
      "0005_personalization_preferences.sql",
    ];
    for (const file of files) {
      const sql = fs.readFileSync(
        path.join(process.cwd(), "supabase", "migrations", file),
        "utf8"
      );
      await pool.query(sql);
      console.log(`Applied ${file}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migration error:", err.message);
  process.exit(1);
});
