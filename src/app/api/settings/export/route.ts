import { withAuth, jsonOk } from "@/lib/utils/api";
import { exportAllUserData } from "@/lib/services/data-management";

export async function GET() {
  return withAuth(async (user) => {
    const payload = await exportAllUserData(user.id);
    return jsonOk(payload);
  });
}
