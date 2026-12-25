import { redirect } from "next/navigation";
import { ensureUserInitialized, getAuthenticatedUser } from "@/lib/auth/session";
import { getUserSettings } from "@/lib/services/settings";
import { GritProvider } from "@/components/layout/GritContext";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  await ensureUserInitialized(user.id, user.email);
  const settings = await getUserSettings(user.id);

  return (
    <GritProvider
      initialUser={user}
      initialProfile={settings.profile}
      initialPreferences={settings.preferences}
      initialGoals={settings.goals}
    >
      <AppShell>{children}</AppShell>
    </GritProvider>
  );
}
