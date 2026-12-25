import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { getInsightsOverview, saveWeeklyReport } from "@/lib/services/insights";
import { getUserSettings } from "@/lib/services/settings";
import {
  buildDeterministicWeeklyNarrative,
  generateNarrativeWeeklyReportWithGemini,
  isGeminiConfigured,
} from "@/lib/ai/gemini";
import {
  generateNarrativeWeeklyReportWithSarvam,
  isSarvamConfigured,
} from "@/lib/ai/sarvam";

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = (await req.json().catch(() => ({}))) as { useAi?: boolean };
    const settings = await getUserSettings(user.id);
    const overview = await getInsightsOverview(user.id, 30);
    const snapshot = overview.currentWeekSnapshot;

    const wantAi = Boolean(body.useAi ?? true) && settings.preferences.ai_enabled;
    const sarvamReady = isSarvamConfigured();
    const geminiReady = isGeminiConfigured();

    let narrative = buildDeterministicWeeklyNarrative(snapshot);
    let aiGenerated = false;
    let modelUsed: string | null = null;
    let fallbackNote: string | null = null;

    if (wantAi && sarvamReady) {
      try {
        const aiRes = await generateNarrativeWeeklyReportWithSarvam(snapshot);
        narrative = aiRes.narrative;
        aiGenerated = true;
        modelUsed = aiRes.modelUsed;
      } catch (err) {
        fallbackNote =
          err instanceof Error
            ? `Sarvam narrative unavailable (${err.message}); falling back.`
            : "Sarvam narrative unavailable; falling back.";
      }
    }

    if (wantAi && !aiGenerated && geminiReady) {
      try {
        const aiRes = await generateNarrativeWeeklyReportWithGemini(snapshot);
        narrative = aiRes.narrative;
        aiGenerated = true;
        modelUsed = aiRes.modelUsed;
        fallbackNote = null;
      } catch (err) {
        fallbackNote =
          err instanceof Error
            ? `AI narrative unavailable (${err.message}); generated deterministic report from stored records.`
            : "AI narrative unavailable; generated deterministic report from stored records.";
      }
    }

    const report = await saveWeeklyReport(
      user.id,
      snapshot.weekStart,
      snapshot.weekEnd,
      snapshot,
      narrative,
      aiGenerated,
      modelUsed
    );

    return jsonOk({ report, fallbackNote }, 201);
  });
}
