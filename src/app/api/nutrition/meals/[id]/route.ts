import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { deleteMeal, updateMeal } from "@/lib/services/nutrition";
import { mealUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = mealUpdateSchema.parse(body);
    const meal = await updateMeal(user.id, id, parsed);
    if (!meal) return jsonError("Meal not found.", 404);
    return jsonOk({ meal });
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const ok = await deleteMeal(user.id, id);
    if (!ok) return jsonError("Meal not found.", 404);
    return jsonOk({ deleted: true });
  });
}
