import { NextRequest } from "next/server";
import { z } from "zod";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { isGeminiConfigured, parseNaturalLanguageLogWithGemini } from "@/lib/ai/gemini";
import { isSarvamConfigured, parseNaturalLanguageLogWithSarvam } from "@/lib/ai/sarvam";
import { getDateKeyInTimezone } from "@/lib/utils/dates";

const schema = z.object({
  text: z.string().trim().min(3).max(1000),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("AI natural-language logging is disabled in Settings.", 403);
    }
    if (!isSarvamConfigured() && !isGeminiConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Use manual logging or configure SARVAM_API_KEY.",
        503
      );
    }

    const body = await req.json();
    const parsed = schema.parse(body);
    const tz = settings.preferences.timezone || "UTC";
    const dateKey = parsed.dateKey || getDateKeyInTimezone(new Date(), tz);

    if (isSarvamConfigured()) {
      try {
        const result = await parseNaturalLanguageLogWithSarvam(parsed.text, dateKey, tz);
        return jsonOk(result);
      } catch (err) {
        if (!isGeminiConfigured()) {
          throw err;
        }
      }
    }

    const result = await parseNaturalLanguageLogWithGemini(parsed.text, dateKey, tz);
    return jsonOk(result);
  });
}
