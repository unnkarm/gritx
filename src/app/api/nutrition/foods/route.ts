import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import {
  createCustomFood,
  searchFoodCatalog,
  toggleFoodFavourite,
} from "@/lib/services/nutrition";
import { customFoodCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const foods = await searchFoodCatalog(user.id, q);
    return jsonOk({ foods });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = customFoodCreateSchema.parse(body);
    const food = await createCustomFood(user.id, {
      ...parsed,
      brand: parsed.brand ?? null,
      fibre_g: parsed.fibre_g ?? null,
      sugar_g: parsed.sugar_g ?? null,
      sodium_mg: parsed.sodium_mg ?? null,
      caffeine_mg: parsed.caffeine_mg ?? null,
    });
    return jsonOk({ food }, 201);
  });
}

export async function PATCH(req: NextRequest) {
  return withAuth(async (user) => {
    const body = (await req.json()) as { id?: string; is_favourite?: boolean };
    if (!body.id || typeof body.is_favourite !== "boolean") {
      return jsonError("id and is_favourite are required.", 400);
    }
    const updated = await toggleFoodFavourite(user.id, body.id, body.is_favourite);
    if (!updated) return jsonError("Custom food not found or read-only.", 404);
    return jsonOk({ food: updated });
  });
}
