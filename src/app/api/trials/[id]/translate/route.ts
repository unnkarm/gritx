import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { listTrialsWithStats, updateTrialVerdictTranslation } from "@/lib/services/trials";
import { isSarvamConfigured, translateWithSarvam } from "@/lib/ai/sarvam";
import { buildDeterministicVerdictSummary } from "@/lib/analytics/bayesian-trials";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { languageCode?: string };
    const languageCode = body.languageCode?.trim() || "hi-IN";

    const trials = await listTrialsWithStats(user.id);
    const trial = trials.find((t) => t.id === id);
    if (!trial) return jsonError("Trial not found.", 404);

    const summaryEn =
      trial.verdict_summary_en?.trim() ||
      buildDeterministicVerdictSummary(trial, trial.posterior);

    if (languageCode === "en-IN" || languageCode === "en") {
      await updateTrialVerdictTranslation(user.id, id, {
        languageCode: "en-IN",
        summaryNative: summaryEn,
        summaryEn,
      });
      return jsonOk({ translatedText: summaryEn, languageCode: "en-IN", modelUsed: "canonical" });
    }

    if (!isSarvamConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Add it to enable Sarvam Translate.",
        503
      );
    }

    const tr = await translateWithSarvam({
      text: summaryEn,
      sourceLanguageCode: "en-IN",
      targetLanguageCode: languageCode,
    });

    await updateTrialVerdictTranslation(user.id, id, {
      languageCode: tr.targetLanguageCode,
      summaryNative: tr.translatedText,
      summaryEn,
    });

    return jsonOk({
      translatedText: tr.translatedText,
      languageCode: tr.targetLanguageCode,
      modelUsed: tr.modelUsed,
    });
  });
}
