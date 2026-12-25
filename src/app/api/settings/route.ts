import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { getUserSettings, updateUserSettings } from "@/lib/services/settings";
import { settingsUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  return withAuth(async (user) => {
    const bundle = await getUserSettings(user.id);
    return jsonOk(bundle);
  });
}

export async function PATCH(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = settingsUpdateSchema.parse(body);
    const updated = await updateUserSettings(user.id, parsed);
    return jsonOk(updated);
  });
}
