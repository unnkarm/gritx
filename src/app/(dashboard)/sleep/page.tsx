import { requireUser } from "@/lib/auth/session";
import { listSleepRecords } from "@/lib/services/sleep";
import { SleepModule } from "@/components/sleep/SleepModule";

export const dynamic = "force-dynamic";

export default async function SleepPage() {
  const user = await requireUser();
  const records = await listSleepRecords(user.id);
  return <SleepModule initialRecords={records} />;
}
