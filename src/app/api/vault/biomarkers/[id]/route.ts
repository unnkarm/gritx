import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteBiomarker } from "@/lib/services/vault";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const deleted = await deleteBiomarker(user.id, id);
    if (!deleted) return jsonError("Biomarker not found.", 404);
    return jsonOk({ deleted: true });
  });
}
