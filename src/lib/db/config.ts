export function isSupabaseConfigured(): boolean {
  if (process.env.GRIT_FORCE_LOCAL_PG === "true") return false;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isDirectPostgresConfigured(): boolean {
  if (process.env.GRIT_FORCE_LOCAL_PG === "true") return false;
  return Boolean(process.env.DATABASE_URL);
}

export function getDbMode(): "supabase" | "postgres" | "pglite" {
  if (isSupabaseConfigured()) return "supabase";
  if (isDirectPostgresConfigured()) return "postgres";
  return "pglite";
}
