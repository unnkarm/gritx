import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteSleepRecord, updateSleepRecord } from "@/lib/services/sleep";
import { sleepUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = sleepUpdateSchema.parse(body);
    const updated = await updateSleepRecord(user.id, id, parsed);
    if (!updated) return jsonError("Sleep record not found.", 404);
    return jsonOk({ record: updated });
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const ok = await deleteSleepRecord(user.id, id);
    if (!ok) return jsonError("Sleep record not found.", 404);
    return jsonOk({ deleted: true });
  });
}
