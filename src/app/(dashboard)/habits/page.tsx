import { requireUser } from "@/lib/auth/session";
import { listHabitsWithStats } from "@/lib/services/habits";
import { getUserSettings } from "@/lib/services/settings";
import { getDateKeyInTimezone } from "@/lib/utils/dates";
import { HabitsModule } from "@/components/habits/HabitsModule";

export const dynamic = "force-dynamic";

export default async function HabitsPage() {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const todayKey = getDateKeyInTimezone(new Date(), settings.preferences.timezone || "UTC");
  const data = await listHabitsWithStats(user.id, todayKey);
  return <HabitsModule initialHabits={data.habits} referenceDate={todayKey} />;
}
