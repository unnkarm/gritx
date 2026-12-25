import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { isSarvamConfigured, transcribeAudioWithSarvam } from "@/lib/ai/sarvam";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const ALLOWED_MODES = new Set(["transcribe", "translate", "verbatim", "translit", "codemix"]);

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("AI voice features are disabled in Settings.", 403);
    }
    if (!isSarvamConfigured()) {
      return jsonError(
        "SARVAM_API_KEY is not configured on the server. Add it to your environment variables to enable voice transcription.",
        503
      );
    }

    const form = await req.formData();
    const audio = form.get("audio");
    const rawMode = form.get("mode");
    const rawLang = form.get("languageCode");

    if (!(audio instanceof File)) {
      return jsonError("An audio recording file is required.", 400);
    }
    if (audio.size === 0) {
      return jsonError("Audio recording is empty.", 400);
    }
    if (audio.size > MAX_AUDIO_BYTES) {
      return jsonError("Audio recording exceeds 10 MB maximum size.", 400);
    }

    const mode =
      typeof rawMode === "string" && ALLOWED_MODES.has(rawMode)
        ? (rawMode as "transcribe" | "translate" | "verbatim" | "translit" | "codemix")
        : "codemix";
    const languageCode = typeof rawLang === "string" ? rawLang.trim() : undefined;

    const result = await transcribeAudioWithSarvam(audio, { mode, languageCode });
    return jsonOk(result);
  });
}
