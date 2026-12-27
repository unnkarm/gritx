import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { clearDemoDataForUser } from "@/lib/services/data-management";

export async function POST() {
  return jsonError("Demo/mock data seeding is disabled.", 410);
}

export async function DELETE() {
  return withAuth(async (user) => {
    const deleted = await clearDemoDataForUser(user.id);
    return jsonOk({ ok: true, deleted });
  });
}
