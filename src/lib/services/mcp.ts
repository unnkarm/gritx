import crypto from "node:crypto";
import { deleteById, findMany, insertOne, updateById } from "@/lib/db/repo";
import { isSupabaseConfigured } from "@/lib/db/config";
import { getPgExecutor } from "@/lib/db/pg-client";
import { createSupabaseAdminClient } from "@/lib/db/supabase-server";
import { listTrialsWithStats } from "./trials";
import { listBiomarkers } from "./vault";
import { getInsightsOverview } from "./insights";
import { getUserSettings } from "./settings";
import { isSarvamConfigured, translateWithSarvam } from "@/lib/ai/sarvam";
import type { McpTokenPublic } from "@/types/grit";

export const MCP_PROTOCOL_VERSION = "2024-11-05";

export const MCP_TOOLS = [
  {
    name: "get_verified_biology_ledger",
    description:
      "Returns completed N-of-1 personal trials with deterministic Bayesian posterior effect sizes, 90% credible intervals, probability of benefit, sample counts, and optional native-language summaries.",
    inputSchema: {
      type: "object",
      properties: {
        include_inconclusive: {
          type: "boolean",
          description: "Include completed trials whose verdict is no_clear_effect or collecting.",
        },
        language_code: {
          type: "string",
          description: "Optional BCP-47 Indian language code (e.g., hi-IN, ta-IN, bn-IN) for translated summaries via Sarvam Translate.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_active_trials",
    description:
      "Returns currently active N-of-1 protocols, daily ON/OFF adherence counts, confounder frequency, and provisional Bayesian posteriors.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_vault_summary",
    description:
      "Returns compressed multi-day trends (sleep, nutrition, activity, mood/energy/stress, habits, biomarkers, and correlations). Strictly excludes private journal entries and body metrics unless both user settings and token scopes opt in.",
    inputSchema: {
      type: "object",
      properties: {
        days: {
          type: "number",
          description: "Lookback window in days (7 to 90). Defaults to 30.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_clinical_brief",
    description:
      "Returns a concise, physician-ready structured brief combining verified N-of-1 outcomes, out-of-range lab biomarkers, weekly averages, and optional Sarvam Translate bilingual summary.",
    inputSchema: {
      type: "object",
      properties: {
        language_code: {
          type: "string",
          description: "Optional target language code (e.g., hi-IN, ta-IN, te-IN, bn-IN, mr-IN) for bilingual doctor/patient handoff.",
        },
      },
      additionalProperties: false,
    },
  },
] as const;

export function hashMcpToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function mapTokenPublic(row: Record<string, unknown>): McpTokenPublic {
  return {
    id: String(row.id),
    label: String(row.label),
    token_prefix: String(row.token_prefix),
    scopes: Array.isArray(row.scopes) ? row.scopes.map(String) : [],
    allow_journal: Boolean(row.allow_journal ?? false),
    allow_body_metrics: Boolean(row.allow_body_metrics ?? false),
    last_used_at: row.last_used_at ? String(row.last_used_at) : null,
    revoked_at: row.revoked_at ? String(row.revoked_at) : null,
    created_at: String(row.created_at),
  };
}

export async function listMcpTokens(userId: string): Promise<McpTokenPublic[]> {
  const rows = await findMany<Record<string, unknown>>("mcp_tokens", userId, {
    orderBy: [{ column: "created_at", ascending: false }],
  });
  return rows.map(mapTokenPublic);
}

export async function createMcpToken(
  userId: string,
  input: {
    label: string;
    allow_journal: boolean;
    allow_body_metrics: boolean;
    scopes: string[];
  }
): Promise<{ token: McpTokenPublic; rawToken: string }> {
  const random = crypto.randomBytes(20).toString("hex");
  const rawToken = `grit_mcp_${random}`;
  const tokenHash = hashMcpToken(rawToken);
  const tokenPrefix = `${rawToken.slice(0, 15)}…`;

  const row = await insertOne<Record<string, unknown>>("mcp_tokens", userId, {
    label: input.label,
    token_hash: tokenHash,
    token_prefix: tokenPrefix,
    scopes: input.scopes,
    allow_journal: input.allow_journal,
    allow_body_metrics: input.allow_body_metrics,
  });

  return { token: mapTokenPublic(row), rawToken };
}

export async function revokeMcpToken(userId: string, id: string): Promise<boolean> {
  const updated = await updateById<Record<string, unknown>>("mcp_tokens", userId, id, {
    revoked_at: new Date().toISOString(),
  });
  return Boolean(updated);
}

export async function deleteMcpToken(userId: string, id: string): Promise<boolean> {
  return deleteById("mcp_tokens", userId, id);
}

export interface ResolvedMcpAuth {
  userId: string;
  tokenId: string | null;
  scopes: string[];
  allowJournal: boolean;
  allowBodyMetrics: boolean;
}

/**
 * Look up a Bearer MCP token across PGlite/direct PG or Supabase admin client.
 * Never returns revoked tokens.
 */
export async function resolveMcpBearerToken(rawToken: string): Promise<ResolvedMcpAuth | null> {
  const clean = rawToken.trim();
  if (!clean.startsWith("grit_mcp_")) return null;
  const tokenHash = hashMcpToken(clean);

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return null;
    const { data, error } = await admin
      .from("mcp_tokens")
      .select("id, user_id, scopes, allow_journal, allow_body_metrics, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error || !data || data.revoked_at) return null;

    await admin
      .from("mcp_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", data.id);

    return {
      userId: String(data.user_id),
      tokenId: String(data.id),
      scopes: Array.isArray(data.scopes) ? data.scopes.map(String) : [],
      allowJournal: Boolean(data.allow_journal ?? false),
      allowBodyMetrics: Boolean(data.allow_body_metrics ?? false),
    };
  }

  const exec = await getPgExecutor();
  const { rows } = await exec.query<Record<string, unknown>>(
    "SELECT id, user_id, scopes, allow_journal, allow_body_metrics, revoked_at FROM mcp_tokens WHERE token_hash = $1 LIMIT 1",
    [tokenHash]
  );
  const row = rows[0];
  if (!row || row.revoked_at) return null;

  await exec.query("UPDATE mcp_tokens SET last_used_at = NOW() WHERE id = $1", [row.id]);

  return {
    userId: String(row.user_id),
    tokenId: String(row.id),
    scopes: Array.isArray(row.scopes) ? row.scopes.map(String) : [],
    allowJournal: Boolean(row.allow_journal ?? false),
    allowBodyMetrics: Boolean(row.allow_body_metrics ?? false),
  };
}

/**
 * Execute a scoped, read-only MCP tool call while strictly enforcing privacy policies.
 */
export async function executeMcpToolCall(
  auth: ResolvedMcpAuth,
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  const settings = await getUserSettings(auth.userId);
  const journalAllowed = auth.allowJournal && settings.preferences.ai_share_journal;
  const bodyMetricsAllowed = auth.allowBodyMetrics && settings.preferences.ai_share_body_metrics;

  const privacyMeta = {
    readOnly: true,
    journalIncluded: journalAllowed,
    bodyMetricsIncluded: bodyMetricsAllowed,
    scopeEnforced: true,
  };

  if (toolName === "get_verified_biology_ledger") {
    if (!auth.scopes.includes("ledger:read")) {
      throw new Error("FORBIDDEN_SCOPE: Token lacks ledger:read scope.");
    }
    const includeInconclusive = Boolean(args.include_inconclusive ?? true);
    const requestedLang = typeof args.language_code === "string" ? args.language_code.trim() : "";

    const trials = await listTrialsWithStats(auth.userId);
    const completed = trials.filter(
      (t) =>
        t.status === "completed" &&
        (includeInconclusive || t.posterior.verdict === "verified_helps" || t.posterior.verdict === "hurts")
    );

    const entries = await Promise.all(
      completed.map(async (t) => {
        const baseSummary = t.verdict_summary_en ?? "";
        let translatedSummary: string | null = t.verdict_summary_native;
        let translationLang = t.native_language_code;

        if (
          requestedLang &&
          requestedLang !== "en-IN" &&
          requestedLang !== "en" &&
          isSarvamConfigured() &&
          baseSummary
        ) {
          try {
            const tr = await translateWithSarvam({
              text: baseSummary,
              sourceLanguageCode: "en-IN",
              targetLanguageCode: requestedLang,
            });
            translatedSummary = tr.translatedText;
            translationLang = tr.targetLanguageCode;
          } catch {
            // Keep existing native summary if translate unavailable
          }
        }

        return {
          id: t.id,
          protocol_key: t.protocol_key,
          title: t.title,
          outcome_metric: t.outcome_metric,
          outcome_unit: t.outcome_unit,
          verdict: t.posterior.verdict,
          comparison_mode: t.posterior.comparisonMode,
          posterior_mean: t.posterior.posteriorMean,
          posterior_sd: t.posterior.posteriorSd,
          credible_interval_90: t.posterior.credibleInterval90,
          probability_helps: t.posterior.probabilityHelps,
          sample_size: {
            on: t.posterior.onSamples,
            off_or_baseline: t.posterior.offSamples,
            total: t.posterior.totalPairedSamples,
          },
          confounders: t.posterior.confounderSummary,
          summary_en: baseSummary,
          summary_native: translatedSummary,
          language_code: translationLang,
          completed_at: t.end_date,
        };
      })
    );

    return {
      schema: "grit-biology-ledger/1.0",
      privacy: privacyMeta,
      count: entries.length,
      entries,
    };
  }

  if (toolName === "get_active_trials") {
    if (!auth.scopes.includes("trials:read")) {
      throw new Error("FORBIDDEN_SCOPE: Token lacks trials:read scope.");
    }
    const trials = await listTrialsWithStats(auth.userId);
    const active = trials
      .filter((t) => t.status === "active")
      .map((t) => ({
        id: t.id,
        title: t.title,
        hypothesis: t.hypothesis,
        outcome_metric: t.outcome_metric,
        outcome_unit: t.outcome_unit,
        start_date: t.start_date,
        target_days: t.target_days,
        checkins_logged: t.checkins.length,
        on_days: t.checkins.filter((c) => c.adhered).length,
        off_days: t.checkins.filter((c) => !c.adhered).length,
        provisional_verdict: t.posterior.verdict,
        provisional_posterior_mean: t.posterior.posteriorMean,
        credible_interval_90: t.posterior.credibleInterval90,
        probability_helps: t.posterior.probabilityHelps,
      }));

    return {
      schema: "grit-active-trials/1.0",
      privacy: privacyMeta,
      count: active.length,
      trials: active,
    };
  }

  if (toolName === "get_vault_summary") {
    if (!auth.scopes.includes("summary:read")) {
      throw new Error("FORBIDDEN_SCOPE: Token lacks summary:read scope.");
    }
    const rawDays = Number(args.days ?? 30);
    const days = Number.isFinite(rawDays) ? Math.max(7, Math.min(90, Math.round(rawDays))) : 30;
    const [insights, biomarkers] = await Promise.all([
      getInsightsOverview(auth.userId, days),
      listBiomarkers(auth.userId, 20),
    ]);

    const snapshot = insights.currentWeekSnapshot;
    const filteredSnapshot = {
      ...snapshot,
      mind: {
        ...snapshot.mind,
        // Journal count/content strictly suppressed unless explicitly permitted
        journalEntriesCount: journalAllowed ? snapshot.mind.journalEntriesCount : null,
      },
      recovery: {
        ...snapshot.recovery,
        latestWeightKg: bodyMetricsAllowed ? snapshot.recovery.latestWeightKg : null,
      },
    };

    return {
      schema: "grit-vault-summary/1.0",
      privacy: privacyMeta,
      period_days: days,
      period_start: insights.periodStart,
      period_end: insights.periodEnd,
      weekly_snapshot: filteredSnapshot,
      top_correlations: insights.insights.slice(0, 6).map((c) => ({
        title: c.title,
        r: c.r,
        sample_size: c.sampleSize,
        confidence: c.confidence,
        summary: c.summary,
      })),
      biomarkers_latest: biomarkers.slice(0, 12).map((b) => ({
        marker: b.marker_name,
        value: b.value,
        unit: b.unit,
        flag: b.flag,
        ref_range: [b.ref_low, b.ref_high],
        date: b.measured_date,
      })),
    };
  }

  if (toolName === "get_clinical_brief") {
    if (!auth.scopes.includes("brief:read")) {
      throw new Error("FORBIDDEN_SCOPE: Token lacks brief:read scope.");
    }
    const requestedLang =
      typeof args.language_code === "string" && args.language_code.trim()
        ? args.language_code.trim()
        : "en-IN";

    const [trials, biomarkers, insights] = await Promise.all([
      listTrialsWithStats(auth.userId),
      listBiomarkers(auth.userId, 25),
      getInsightsOverview(auth.userId, 30),
    ]);

    const verified = trials.filter((t) => t.status === "completed");
    const flaggedMarkers = biomarkers.filter((b) => b.flag === "low" || b.flag === "high");

    const sleepAvgHrs = insights.currentWeekSnapshot.sleep.avgDurationMinutes
      ? (insights.currentWeekSnapshot.sleep.avgDurationMinutes / 60).toFixed(1)
      : "N/A";
    const proteinAvg = insights.currentWeekSnapshot.nutrition.avgProteinG ?? "N/A";
    const verifiedLine =
      verified.length > 0
        ? verified
            .map(
              (t) =>
                `${t.title}: ${t.posterior.verdict} (${t.posterior.posteriorMean >= 0 ? "+" : ""}${t.posterior.posteriorMean} ${t.outcome_unit}, P=${Math.round(t.posterior.probabilityHelps * 100)}%, n=${t.posterior.totalPairedSamples})`
            )
            .join("; ")
        : "No completed N-of-1 trials yet.";
    const markerLine =
      flaggedMarkers.length > 0
        ? flaggedMarkers
            .map((m) => `${m.marker_name}: ${m.value} ${m.unit} (${m.flag})`)
            .join("; ")
        : "No out-of-range lab markers recorded.";

    const briefEn = `GRIT Clinical Brief (${insights.periodStart} to ${insights.periodEnd}): Weekly sleep averaged ${sleepAvgHrs}h, protein ${proteinAvg}g/day, ${insights.currentWeekSnapshot.activity.workoutsCount} workouts logged. Verified N-of-1 findings: ${verifiedLine}. Flagged biomarkers: ${markerLine}. Observational self-tracking summary; not a medical diagnosis.`;

    let briefNative: string | null = null;
    if (requestedLang !== "en-IN" && requestedLang !== "en" && isSarvamConfigured()) {
      try {
        const tr = await translateWithSarvam({
          text: briefEn,
          sourceLanguageCode: "en-IN",
          targetLanguageCode: requestedLang,
        });
        briefNative = tr.translatedText;
      } catch {
        briefNative = null;
      }
    }

    return {
      schema: "grit-clinical-brief/1.0",
      privacy: privacyMeta,
      language_code: requestedLang,
      brief_en: briefEn,
      brief_native: briefNative,
      verified_trials_count: verified.length,
      flagged_biomarkers: flaggedMarkers.map((m) => ({
        marker: m.marker_name,
        value: m.value,
        unit: m.unit,
        flag: m.flag,
        ref_low: m.ref_low,
        ref_high: m.ref_high,
        measured_date: m.measured_date,
      })),
    };
  }

  throw new Error(`UNKNOWN_TOOL: Tool "${toolName}" does not exist.`);
}
