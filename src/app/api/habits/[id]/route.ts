import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteHabit, updateHabit } from "@/lib/services/habits";
import { habitUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = habitUpdateSchema.parse(body);
    const habit = await updateHabit(user.id, id, parsed);
    if (!habit) return jsonError("Habit not found.", 404);
    return jsonOk({ habit });
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const ok = await deleteHabit(user.id, id);
    if (!ok) return jsonError("Habit not found.", 404);
    return jsonOk({ deleted: true });
  });
}
