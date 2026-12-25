import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { getInsightsOverview } from "@/lib/services/insights";
import { isGeminiConfigured } from "@/lib/ai/gemini";
import { isSarvamConfigured } from "@/lib/ai/sarvam";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const daysParam = Number(req.nextUrl.searchParams.get("days") ?? "30");
    const periodDays = Number.isFinite(daysParam) && daysParam >= 7 && daysParam <= 180 ? daysParam : 30;
    const data = await getInsightsOverview(user.id, periodDays);
    return jsonOk({
      ...data,
      sarvamConfigured: isSarvamConfigured(),
      geminiConfigured: isGeminiConfigured(),
    });
  });
}
