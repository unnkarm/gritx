import { NextRequest } from "next/server";
import { z } from "zod";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { getInsightsOverview, loadAllTrackingData } from "@/lib/services/insights";
import { askGritIntelligenceWithGemini, isGeminiConfigured } from "@/lib/ai/gemini";
import { askGritIntelligenceWithSarvam, isSarvamConfigured } from "@/lib/ai/sarvam";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";

const askSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  days: z.number().int().min(7).max(90).default(30),
  languageCode: z.string().max(20).optional(),
});

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("GRIT Intelligence AI features are disabled in Settings.", 403);
    }
    if (!isSarvamConfigured() && !isGeminiConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Add it to your environment variables to use GRIT Intelligence.",
        503
      );
    }

    const body = await req.json();
    const parsed = askSchema.parse(body);

    const tz = settings.preferences.timezone || "UTC";
    const endKey = getDateKeyInTimezone(new Date(), tz);
    const startKey = addDaysToDateKey(endKey, -(parsed.days - 1));

    const [overview, raw] = await Promise.all([
      getInsightsOverview(user.id, parsed.days),
      loadAllTrackingData(user.id, startKey, endKey),
    ]);

    // Minimise personal data sent to Gemini; respect ai_share_journal and ai_share_body_metrics
    const compactSummary: Record<string, unknown> = {
      period: { start: startKey, end: endKey, days: parsed.days, timezone: tz },
      currentWeek: overview.currentWeekSnapshot,
      previousWeek: overview.previousWeekSnapshot,
      calculatedCorrelations: overview.insights,
      insufficientDataPairs: overview.insufficientPairs,
      recentSleepRecords: raw.sleep.slice(0, 14).map((s) => ({
        date: s.record_date,
        durationMinutes: s.duration_minutes,
        quality: s.sleep_quality,
        freshness: s.morning_freshness,
      })),
      recentActivities: raw.activities.slice(0, 20).map((a) => ({
        date: a.activity_date,
        type: a.activity_type,
        durationMinutes: a.duration_minutes,
        steps: a.steps,
        intensity: a.intensity,
      })),
      recentMoodEnergyStress: {
        moods: raw.moods.slice(0, 20).map((m) => ({
          date: m.log_date,
          label: m.mood_label,
          intensity: m.intensity,
        })),
        energy: raw.energy.slice(0, 20).map((e) => ({ date: e.log_date, level: e.level })),
        stress: raw.stress.slice(0, 20).map((s) => ({ date: s.log_date, level: s.level })),
      },
      habits: raw.habits.map((h) => ({
        name: h.name,
        category: h.category,
        completionsInPeriod: raw.habitCompletions.filter(
          (c) => c.habit_id === h.id && c.status === "completed"
        ).length,
      })),
    };

    if (settings.preferences.ai_share_body_metrics) {
      compactSummary.recentBodyMetrics = raw.bodyMetrics.slice(0, 20).map((b) => ({
        date: b.metric_date,
        type: b.metric_type,
        value: b.value,
        unit: b.unit,
      }));
    }

    if (settings.preferences.ai_share_journal) {
      compactSummary.journalThemes = raw.journal.slice(0, 10).map((j) => ({
        date: j.entry_date,
        mood: j.mood_label,
        tags: j.tags,
        excerpt: j.content.slice(0, 300),
      }));
    }

    if (isSarvamConfigured()) {
      try {
        const result = await askGritIntelligenceWithSarvam(
          parsed.question,
          compactSummary,
          parsed.languageCode ?? settings.preferences.assistant_language,
          settings.preferences.coaching_style
        );
        return jsonOk(result);
      } catch (err) {
        if (!isGeminiConfigured()) {
          throw err;
        }
      }
    }

    const result = await askGritIntelligenceWithGemini(
      parsed.question,
      compactSummary,
      parsed.languageCode ?? settings.preferences.assistant_language,
      settings.preferences.coaching_style
    );
    return jsonOk(result);
  });
}
