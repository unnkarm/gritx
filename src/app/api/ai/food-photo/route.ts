import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { analyzeFoodPhotoWithGemini, isGeminiConfigured } from "@/lib/ai/gemini";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("AI food analysis is disabled in Settings.", 403);
    }
    if (!isGeminiConfigured()) {
      return jsonError(
        "GEMINI_API_KEY is not configured on the server. Add it in your environment variables to enable photo analysis.",
        503
      );
    }

    const form = await req.formData();
    const file = form.get("image");
    const note = form.get("note");

    if (!(file instanceof File)) {
      return jsonError("An image file is required.", 400);
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return jsonError("Unsupported image format. Upload JPEG, PNG, WEBP, or HEIC.", 400);
    }
    if (file.size > MAX_BYTES) {
      return jsonError("Image exceeds 8 MB maximum size.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const analysis = await analyzeFoodPhotoWithGemini(
      base64,
      file.type,
      typeof note === "string" ? note.slice(0, 300) : undefined
    );

    return jsonOk({ analysis, disclaimer: "AI nutrition values are visual estimates. Review and adjust portions before saving." });
  });
}
