import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth, jsonError } from "@/lib/utils/api";
import { getUserSettings } from "@/lib/services/settings";
import { isSarvamConfigured, synthesizeSpeechStreamWithSarvam } from "@/lib/ai/sarvam";

const speakSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  languageCode: z.string().max(20).nullable().optional(),
  speaker: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    if (!settings.preferences.ai_enabled) {
      return jsonError("AI voice playback is disabled in Settings.", 403);
    }
    if (!isSarvamConfigured()) {
      return jsonError("SARVAM_API_KEY is not configured on the server.", 503);
    }

    const body = await req.json();
    const parsed = speakSchema.parse(body);

    const upstream = await synthesizeSpeechStreamWithSarvam({
      text: parsed.text,
      languageCode: parsed.languageCode,
      speaker: parsed.speaker,
    });

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  });
}
