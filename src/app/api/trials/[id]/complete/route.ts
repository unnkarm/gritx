import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { completeTrialAndPersistVerdict, listTrialsWithStats } from "@/lib/services/trials";
import {
  explainTrialVerdictWithSarvam,
  isSarvamConfigured,
  translateWithSarvam,
} from "@/lib/ai/sarvam";
import { buildDeterministicVerdictSummary } from "@/lib/analytics/bayesian-trials";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { languageCode?: string };
    const langCode = body.languageCode?.trim() || "en-IN";

    const trials = await listTrialsWithStats(user.id);
    const trial = trials.find((t) => t.id === id);
    if (!trial) return jsonError("Trial not found.", 404);

    let summaryEn = buildDeterministicVerdictSummary(trial, trial.posterior);
    let modelUsed: string | null = "deterministic-bayesian";
    let summaryNative: string | null = null;

    if (isSarvamConfigured()) {
      try {
        const explained = await explainTrialVerdictWithSarvam({
          title: trial.title,
          hypothesis: trial.hypothesis,
          outcomeMetric: trial.outcome_metric,
          outcomeUnit: trial.outcome_unit,
          higherIsBetter: trial.higher_is_better,
          posterior: {
            comparisonMode: trial.posterior.comparisonMode,
            posteriorMean: trial.posterior.posteriorMean,
            posteriorSd: trial.posterior.posteriorSd,
            credibleInterval90: trial.posterior.credibleInterval90,
            probabilityHelps: trial.posterior.probabilityHelps,
            onSamples: trial.posterior.onSamples,
            offSamples: trial.posterior.offSamples,
            totalPairedSamples: trial.posterior.totalPairedSamples,
            verdict: trial.posterior.verdict,
            confounderSummary: trial.posterior.confounderSummary,
          },
        });
        if (explained.summaryEn) {
          summaryEn = explained.summaryEn;
          modelUsed = explained.modelUsed;
        }
      } catch {
        // Keep deterministic summary as guaranteed fallback
      }

      if (langCode !== "en-IN" && langCode !== "en") {
        try {
          const tr = await translateWithSarvam({
            text: summaryEn,
            sourceLanguageCode: "en-IN",
            targetLanguageCode: langCode,
          });
          summaryNative = tr.translatedText;
        } catch {
          summaryNative = null;
        }
      }
    }

    const updated = await completeTrialAndPersistVerdict(user.id, id, {
      summaryEn,
      summaryNative,
      languageCode: langCode,
    });
    if (!updated) return jsonError("Trial could not be completed.", 500);

    return jsonOk({ trial: updated, modelUsed });
  });
}
