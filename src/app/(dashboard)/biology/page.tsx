import { requireUser } from "@/lib/auth/session";
import { listTrialsWithStats } from "@/lib/services/trials";
import { listBiomarkers } from "@/lib/services/vault";
import { listMcpTokens } from "@/lib/services/mcp";
import { getUserSettings } from "@/lib/services/settings";
import { isSarvamConfigured } from "@/lib/ai/sarvam";
import { TRIAL_PROTOCOL_LIBRARY } from "@/lib/analytics/bayesian-trials";
import { getDateKeyInTimezone } from "@/lib/utils/dates";
import { BiologyModule } from "@/components/biology/BiologyModule";

export const dynamic = "force-dynamic";

export default async function BiologyPage() {
  const user = await requireUser();
  const [trials, biomarkers, tokens, settings] = await Promise.all([
    listTrialsWithStats(user.id),
    listBiomarkers(user.id),
    listMcpTokens(user.id),
    getUserSettings(user.id),
  ]);

  const todayKey = getDateKeyInTimezone(new Date(), settings.preferences.timezone || "UTC");

  return (
    <BiologyModule
      initialData={{
        trials,
        protocols: TRIAL_PROTOCOL_LIBRARY,
        biomarkers,
        tokens,
        sarvamConfigured: isSarvamConfigured(),
        todayKey,
      }}
    />
  );
}
