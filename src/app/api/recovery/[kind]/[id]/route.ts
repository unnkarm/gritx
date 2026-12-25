import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteBodyMetric, deleteRecoveryLog } from "@/lib/services/recovery";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  return withAuth(async (user) => {
    const { kind, id } = await context.params;
    let ok = false;
    if (kind === "metric") ok = await deleteBodyMetric(user.id, id);
    else if (kind === "recovery") ok = await deleteRecoveryLog(user.id, id);
    else return jsonError("Invalid recovery kind.", 400);

    if (!ok) return jsonError("Record not found.", 404);
    return jsonOk({ deleted: true });
  });
}
