import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteActivity, updateActivity } from "@/lib/services/activity";
import { activityUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = activityUpdateSchema.parse(body);
    const updated = await updateActivity(user.id, id, parsed);
    if (!updated) return jsonError("Activity record not found.", 404);
    return jsonOk({ record: updated });
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const ok = await deleteActivity(user.id, id);
    if (!ok) return jsonError("Activity record not found.", 404);
    return jsonOk({ deleted: true });
  });
}
