import { NextResponse } from "next/server";
import { getDbMode } from "@/lib/db/config";
import { isGeminiConfigured } from "@/lib/ai/gemini";
import { isSarvamConfigured } from "@/lib/ai/sarvam";
import { getPgExecutor } from "@/lib/db/pg-client";

export const dynamic = "force-dynamic";

export async function GET() {
  const mode = getDbMode();
  const geminiConfigured = isGeminiConfigured();
  const sarvamConfigured = isSarvamConfigured();

  try {
    if (mode === "supabase") {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      const res = await fetch(`${url}/rest/v1/profiles?select=user_id&limit=1`, {
        headers: {
          apikey: anonKey ?? "",
          Authorization: `Bearer ${anonKey ?? ""}`,
        },
        cache: "no-store",
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            mode,
            geminiConfigured,
            database: "schema_or_connection_error",
            status: res.status,
            hint: "Verify Supabase URL/anon key and ensure 0001_initial_schema.sql and 0002_rls_policies.sql have been run.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({
        ok: true,
        mode,
        geminiConfigured,
        sarvamConfigured,
        database: "connected",
      });
    }

    const exec = await getPgExecutor();
    await exec.query("SELECT 1 AS ok");
    return NextResponse.json({
      ok: true,
      mode,
      geminiConfigured,
      sarvamConfigured,
      database: "connected",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode,
        geminiConfigured,
        database: "error",
        error: err instanceof Error ? err.message : "Database check failed.",
      },
      { status: 503 }
    );
  }
}
