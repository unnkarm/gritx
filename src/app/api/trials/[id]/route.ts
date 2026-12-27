import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteTrial } from "@/lib/services/trials";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const deleted = await deleteTrial(user.id, id);
    if (!deleted) return jsonError("Trial not found.", 404);
    return jsonOk({ deleted: true });
  });
}
