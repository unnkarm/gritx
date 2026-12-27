import { NextRequest } from "next/server";
import { z } from "zod";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { getInsightsOverview, loadAllTrackingData } from "@/lib/services/insights";
import { listTrialsWithStats } from "@/lib/services/trials";
import { isSarvamConfigured, runSarvamVoiceAgentTurn } from "@/lib/ai/sarvam";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1200),
      })
    )
    .max(12)
    .default([]),
  languageCode: z.string().max(20).optional(),
  sessionId: z.string().max(100).optional(),
});

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("GRIT AI features are disabled in Settings.", 403);
    }
    if (!isSarvamConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Add it to your environment variables to enable the GRIT Voice Agent.",
        503
      );
    }

    const body = await req.json();
    const parsed = chatSchema.parse(body);

    const tz = settings.preferences.timezone || "UTC";
    const endKey = getDateKeyInTimezone(new Date(), tz);
    const startKey = addDaysToDateKey(endKey, -13);

    const [overview, raw, trials] = await Promise.all([
      getInsightsOverview(user.id, 14),
      loadAllTrackingData(user.id, startKey, endKey),
      listTrialsWithStats(user.id),
    ]);

    const compactSummary: Record<string, unknown> = {
      period: { start: startKey, end: endKey, timezone: tz },
      userName: settings.profile.display_name,
      currentWeek: overview.currentWeekSnapshot,
      previousWeek: overview.previousWeekSnapshot,
      activeBodyTests: trials
        .filter((t) => t.status === "active")
        .map((t) => ({
          id: t.id,
          title: t.title,
          outcome: t.outcome_metric,
          daysLogged: t.checkins.length,
          targetDays: t.target_days,
          status: t.posterior.verdict,
          likelihoodHelpsPct: Math.round(t.posterior.probabilityHelps * 100),
          estimatedChange: `${t.posterior.posteriorMean >= 0 ? "+" : ""}${t.posterior.posteriorMean} ${t.outcome_unit}`,
        })),
      provenPlaybook: trials
        .filter((t) => t.status === "completed")
        .map((t) => ({
          title: t.title,
          verdict: t.posterior.verdict,
          estimatedChange: `${t.posterior.posteriorMean >= 0 ? "+" : ""}${t.posterior.posteriorMean} ${t.outcome_unit}`,
          likelihoodHelpsPct: Math.round(t.posterior.probabilityHelps * 100),
          summary: t.verdict_summary_en,
        })),
      recentSleep: raw.sleep.slice(0, 7).map((s) => ({
        date: s.record_date,
        durationMinutes: s.duration_minutes,
        quality: s.sleep_quality,
      })),
      recentMeals: raw.meals.slice(0, 7).map((m) => ({
        date: m.meal_date,
        category: m.category,
        calories: Math.round(m.items.reduce((acc, i) => acc + i.calories, 0)),
        proteinG: Number(m.items.reduce((acc, i) => acc + i.protein_g, 0).toFixed(1)),
      })),
      recentWaterMlToday: raw.water
        .filter((w) => w.log_date === endKey)
        .reduce((acc, w) => acc + w.amount_ml, 0),
      recentActivities: raw.activities.slice(0, 7).map((a) => ({
        date: a.activity_date,
        type: a.activity_type,
        durationMinutes: a.duration_minutes,
        steps: a.steps,
      })),
      recentMoods: raw.moods.slice(0, 7).map((m) => ({
        date: m.log_date,
        label: m.mood_label,
        intensity: m.intensity,
      })),
      recentEnergy: raw.energy.slice(0, 7).map((e) => ({ date: e.log_date, level: e.level })),
      recentStress: raw.stress.slice(0, 7).map((s) => ({ date: s.log_date, level: s.level })),
      habits: raw.habits.map((h) => ({
        id: h.id,
        name: h.name,
        category: h.category,
        completedToday: raw.habitCompletions.some(
          (c) => c.habit_id === h.id && c.completed_date === endKey && c.status === "completed"
        ),
        completionsInPeriod: raw.habitCompletions.filter(
          (c) => c.habit_id === h.id && c.status === "completed"
        ).length,
      })),
    };

    if (settings.preferences.ai_share_body_metrics) {
      compactSummary.recentBodyMetrics = raw.bodyMetrics.slice(0, 7).map((b) => ({
        date: b.metric_date,
        type: b.metric_type,
        value: b.value,
        unit: b.unit,
      }));
    }

    if (settings.preferences.ai_share_journal) {
      compactSummary.journalExcerpts = raw.journal.slice(0, 5).map((j) => ({
        date: j.entry_date,
        mood: j.mood_label,
        excerpt: j.content.slice(0, 220),
      }));
    }

    const result = await runSarvamVoiceAgentTurn({
      message: parsed.message,
      history: parsed.history,
      compactSummary,
      currentDateKey: endKey,
      timezone: tz,
      languageCode: parsed.languageCode ?? settings.preferences.assistant_language,
      primaryFocus: settings.preferences.primary_focus,
      coachingStyle: settings.preferences.coaching_style,
      sessionId: parsed.sessionId ?? user.id,
    });

    return jsonOk({
      reply: result.reply,
      action: result.action,
      modelUsed: result.modelUsed,
      languageCode: parsed.languageCode ?? settings.preferences.assistant_language,
    });
  });
}
