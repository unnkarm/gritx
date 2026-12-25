import { requireUser } from "@/lib/auth/session";
import { listRecoveryData } from "@/lib/services/recovery";
import { RecoveryModule } from "@/components/recovery/RecoveryModule";

export const dynamic = "force-dynamic";

export default async function RecoveryPage() {
  const user = await requireUser();
  const data = await listRecoveryData(user.id);
  return (
    <RecoveryModule
      initialBodyMetrics={data.bodyMetrics}
      initialRecoveryLogs={data.recoveryLogs}
    />
  );
}
