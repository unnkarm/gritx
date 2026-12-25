import { getAuthenticatedUser } from "@/lib/auth/session";
import { getDbMode } from "@/lib/db/config";
import { jsonOk } from "@/lib/utils/api";

export async function GET() {
  const user = await getAuthenticatedUser();
  return jsonOk({
    authenticated: Boolean(user),
    user,
    mode: getDbMode(),
  });
}
