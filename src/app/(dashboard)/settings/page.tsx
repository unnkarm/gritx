import { requireUser } from "@/lib/auth/session";
import { getUserSettings } from "@/lib/services/settings";
import { SettingsModule } from "@/components/settings/SettingsModule";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const bundle = await getUserSettings(user.id);
  return (
    <SettingsModule
      initialProfile={bundle.profile}
      initialPreferences={bundle.preferences}
      initialGoals={bundle.goals}
    />
  );
}
