import { requireUser } from "@/lib/auth/session";
import { getInsightsOverview } from "@/lib/services/insights";
import { isGeminiConfigured } from "@/lib/ai/gemini";
import { isSarvamConfigured } from "@/lib/ai/sarvam";
import { InsightsModule } from "@/components/insights/InsightsModule";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const user = await requireUser();
  const data = await getInsightsOverview(user.id, 30);
  return (
    <InsightsModule
      initialData={{
        ...data,
        sarvamConfigured: isSarvamConfigured(),
        geminiConfigured: isGeminiConfigured(),
      }}
    />
  );
}
