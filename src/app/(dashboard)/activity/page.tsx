import { requireUser } from "@/lib/auth/session";
import { listActivities } from "@/lib/services/activity";
import { ActivityModule } from "@/components/activity/ActivityModule";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await requireUser();
  const records = await listActivities(user.id);
  return <ActivityModule initialRecords={records} />;
}
