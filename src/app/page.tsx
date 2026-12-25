import { ensureUserInitialized, getAuthenticatedUser } from "@/lib/auth/session";
import { getUserSettings } from "@/lib/services/settings";
import { getOverviewSnapshot } from "@/lib/services/overview";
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
  const [settings, initialData] = await Promise.all([
    getUserSettings(user.id),
    getOverviewSnapshot(user.id),
  ]);

  return (
    <GritProvider
      initialUser={user}
      initialProfile={settings.profile}
      initialPreferences={settings.preferences}
      initialGoals={settings.goals}
    >
      <AppShell>
        <OverviewDashboard initialData={initialData} />
      </AppShell>
    </GritProvider>
  );
}
