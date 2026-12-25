import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteWaterLog } from "@/lib/services/nutrition";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const ok = await deleteWaterLog(user.id, id);
    if (!ok) return jsonError("Water log not found.", 404);
    return jsonOk({ deleted: true });
  });
}
