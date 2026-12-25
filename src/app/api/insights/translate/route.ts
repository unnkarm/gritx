import { NextRequest } from "next/server";
import { z } from "zod";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import {
  isSarvamConfigured,
  normalizeSarvamLanguage,
  translateWithSarvam,
} from "@/lib/ai/sarvam";

const narrativeSchema = z.object({
  overview: z.string().optional(),
  activitySummary: z.string().optional(),
  sleepSummary: z.string().optional(),
  nutritionSummary: z.string().optional(),
  mindSummary: z.string().optional(),
  habitSummary: z.string().optional(),
  notableTrends: z.array(z.string()).optional(),
  potentialCorrelations: z.array(z.string()).optional(),
  attentionAreas: z.array(z.string()).optional(),
});

const translateSchema = z.object({
  targetLanguageCode: z.string().min(2).max(20),
  sourceLanguageCode: z.string().min(2).max(20).optional(),
  text: z.string().trim().min(1).max(2000).optional(),
  narrative: narrativeSchema.optional(),
});

async function translateJoined(
  items: string[],
  targetLanguageCode: string,
  sourceLanguageCode?: string
): Promise<string[]> {
  if (items.length === 0) return [];
  const sep = "\n|||\n";
  const joined = items.join(sep);
  if (joined.length <= 1900) {
    const res = await translateWithSarvam({
      text: joined,
      targetLanguageCode,
      sourceLanguageCode,
    });
    const parts = res.translatedText.split(/\s*\|\|\|\s*/);
    if (parts.length === items.length) {
      return parts.map((p) => p.trim());
    }
  }
  return Promise.all(
    items.map(async (item) => {
      const res = await translateWithSarvam({
        text: item,
        targetLanguageCode,
        sourceLanguageCode,
      });
      return res.translatedText;
    })
  );
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("GRIT AI translation is disabled in Settings.", 403);
    }
    if (!isSarvamConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Add it to enable Sarvam Translate.",
        503
      );
    }

    const body = await req.json();
    const parsed = translateSchema.parse(body);
    const targetLanguageCode = normalizeSarvamLanguage(parsed.targetLanguageCode);

    if (parsed.text) {
      const result = await translateWithSarvam({
        text: parsed.text,
        targetLanguageCode,
        sourceLanguageCode: parsed.sourceLanguageCode,
      });
      return jsonOk(result);
    }

    if (parsed.narrative) {
      const n = parsed.narrative;
      const scalarFields: Array<{ key: keyof typeof n; value: string }> = [];
      for (const key of [
        "overview",
        "activitySummary",
        "sleepSummary",
        "nutritionSummary",
        "mindSummary",
        "habitSummary",
      ] as const) {
        const val = n[key];
        if (typeof val === "string" && val.trim()) {
          scalarFields.push({ key, value: val.trim() });
        }
      }

      const [translatedScalars, trends, correlations, attention] = await Promise.all([
        translateJoined(
          scalarFields.map((s) => s.value),
          targetLanguageCode,
          parsed.sourceLanguageCode
        ),
        translateJoined(
          n.notableTrends ?? [],
          targetLanguageCode,
          parsed.sourceLanguageCode
        ),
        translateJoined(
          n.potentialCorrelations ?? [],
          targetLanguageCode,
          parsed.sourceLanguageCode
        ),
        translateJoined(
          n.attentionAreas ?? [],
          targetLanguageCode,
          parsed.sourceLanguageCode
        ),
      ]);

      const translatedNarrative: z.infer<typeof narrativeSchema> = {
        notableTrends: trends,
        potentialCorrelations: correlations,
        attentionAreas: attention,
      };
      scalarFields.forEach((field, idx) => {
        if (field.key === "overview") translatedNarrative.overview = translatedScalars[idx];
        if (field.key === "activitySummary")
          translatedNarrative.activitySummary = translatedScalars[idx];
        if (field.key === "sleepSummary") translatedNarrative.sleepSummary = translatedScalars[idx];
        if (field.key === "nutritionSummary")
          translatedNarrative.nutritionSummary = translatedScalars[idx];
        if (field.key === "mindSummary") translatedNarrative.mindSummary = translatedScalars[idx];
        if (field.key === "habitSummary") translatedNarrative.habitSummary = translatedScalars[idx];
      });

      return jsonOk({
        narrative: translatedNarrative,
        targetLanguageCode,
        modelUsed: process.env.SARVAM_TRANSLATE_MODEL?.trim() || "sarvam-translate:v1",
      });
    }

    return jsonError("Provide either 'text' or 'narrative' to translate.", 400);
  });
}
