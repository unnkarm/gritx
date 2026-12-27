import { ensureUserInitialized, getAuthenticatedUser } from "@/lib/auth/session";
import { getUserSettings } from "@/lib/services/settings";
import { getOverviewSnapshot } from "@/lib/services/overview";
import { listTrialsWithStats } from "@/lib/services/trials";
import { listBiomarkers } from "@/lib/services/vault";
import { isSarvamConfigured } from "@/lib/ai/sarvam";
import { GritProvider } from "@/components/layout/GritContext";
import { AppShell } from "@/components/layout/AppShell";
import { OverviewDashboard } from "@/components/overview/OverviewDashboard";
import { LandingPage } from "@/components/landing/LandingPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return <LandingPage />;
  }

  await ensureUserInitialized(user.id, user.email);
  const [settings, initialData, trials, biomarkers] = await Promise.all([
    getUserSettings(user.id),
    getOverviewSnapshot(user.id),
    listTrialsWithStats(user.id),
    listBiomarkers(user.id, 10),
  ]);

  const activeTrial = trials.find((t) => t.status === "active") ?? null;
  const provenTrial =
    trials.find((t) => t.status === "completed" && t.posterior.verdict === "verified_helps") ??
    trials.find((t) => t.status === "completed") ??
    null;

  const playbookSummary = {
    activeCount: trials.filter((t) => t.status === "active").length,
    provenCount: trials.filter((t) => t.status === "completed").length,
    labCount: biomarkers.length,
    sarvamConfigured: isSarvamConfigured(),
    activeTrial: activeTrial
      ? {
          title: activeTrial.title,
          daysLogged: activeTrial.checkins.length,
          targetDays: activeTrial.target_days,
          likelihoodHelpsPct: Math.round(activeTrial.posterior.probabilityHelps * 100),
        }
      : null,
    provenTrial: provenTrial
      ? {
          title: provenTrial.title,
          deltaText: `${provenTrial.posterior.posteriorMean >= 0 ? "+" : ""}${provenTrial.posterior.posteriorMean} ${provenTrial.outcome_unit}`,
          likelihoodHelpsPct: Math.round(provenTrial.posterior.probabilityHelps * 100),
        }
      : null,
  };

  return (
    <GritProvider
      initialUser={user}
      initialProfile={settings.profile}
      initialPreferences={settings.preferences}
      initialGoals={settings.goals}
    >
      <AppShell>
        <OverviewDashboard initialData={initialData} playbookSummary={playbookSummary} />
      </AppShell>
    </GritProvider>
  );
}
