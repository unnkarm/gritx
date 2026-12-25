import { withAuth, jsonOk } from "@/lib/utils/api";
import { getSarvamConfig, isSarvamConfigured } from "@/lib/ai/sarvam";
import { SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";

export const dynamic = "force-dynamic";

export async function GET() {
  return withAuth(async () => {
    const cfg = getSarvamConfig();
    return jsonOk({
      configured: isSarvamConfigured(),
      llmModel: cfg.llmModel,
      sttModel: cfg.sttModel,
      ttsModel: cfg.ttsModel,
      translateModel: cfg.translateModel,
      supportedLanguages: SARVAM_LANGUAGES.length,
    });
  });
}
