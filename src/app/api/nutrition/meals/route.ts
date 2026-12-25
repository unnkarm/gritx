import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { createMeal, listMeals } from "@/lib/services/nutrition";
import { mealCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const meals = await listMeals(user.id, { startDate, endDate });
    return jsonOk({ meals });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = mealCreateSchema.parse(body);
    const meal = await createMeal(user.id, parsed);
    return jsonOk({ meal }, 201);
  });
}
