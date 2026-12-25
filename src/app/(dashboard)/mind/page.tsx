import { requireUser } from "@/lib/auth/session";
import { listMindData } from "@/lib/services/mind";
import { MindModule } from "@/components/mind/MindModule";

export const dynamic = "force-dynamic";

export default async function MindPage() {
  const user = await requireUser();
  const data = await listMindData(user.id);
  return <MindModule initialData={data} />;
}
