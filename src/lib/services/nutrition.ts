import {
  deleteById,
  deleteWhere,
  findById,
  findMany,
  insertMany,
  insertOne,
  toNum,
  toNullableNum,
  updateById,
} from "@/lib/db/repo";
import { isSupabaseConfigured } from "@/lib/db/config";
import { getPgExecutor } from "@/lib/db/pg-client";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/db/supabase-server";
import { BASELINE_FOODS } from "./baseline-foods";
import type { FoodDatabaseItem, FoodItem, Meal, MealCategory, WaterLog } from "@/types/grit";

function mapFoodItem(row: Record<string, unknown>): FoodItem {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    meal_id: String(row.meal_id),
    food_database_id: row.food_database_id ? String(row.food_database_id) : null,
    name: String(row.name),
    quantity: toNum(row.quantity, 1),
    unit: String(row.unit ?? "serving"),
    serving_size: row.serving_size ? String(row.serving_size) : null,
    calories: toNum(row.calories),
    protein_g: toNum(row.protein_g),
    carbs_g: toNum(row.carbs_g),
    fat_g: toNum(row.fat_g),
    fibre_g: toNullableNum(row.fibre_g),
    sugar_g: toNullableNum(row.sugar_g),
    sodium_mg: toNullableNum(row.sodium_mg),
    caffeine_mg: toNullableNum(row.caffeine_mg),
    micronutrients:
      row.micronutrients && typeof row.micronutrients === "object"
        ? (row.micronutrients as Record<string, number>)
        : {},
    is_estimate: Boolean(row.is_estimate ?? false),
    confidence: (row.confidence as FoodItem["confidence"]) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapFoodDb(row: Record<string, unknown>): FoodDatabaseItem {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    name: String(row.name),
    brand: row.brand ? String(row.brand) : null,
    serving_size: String(row.serving_size ?? "100 g"),
    serving_quantity: toNum(row.serving_quantity, 100),
    serving_unit: String(row.serving_unit ?? "g"),
    calories: toNum(row.calories),
    protein_g: toNum(row.protein_g),
    carbs_g: toNum(row.carbs_g),
    fat_g: toNum(row.fat_g),
    fibre_g: toNullableNum(row.fibre_g),
    sugar_g: toNullableNum(row.sugar_g),
    sodium_mg: toNullableNum(row.sodium_mg),
    caffeine_mg: toNullableNum(row.caffeine_mg),
    micronutrients:
      row.micronutrients && typeof row.micronutrients === "object"
        ? (row.micronutrients as Record<string, number>)
        : {},
    is_favourite: Boolean(row.is_favourite ?? false),
    use_count: toNum(row.use_count),
    last_used_at: row.last_used_at ? String(row.last_used_at) : null,
  };
}

function mapWater(row: Record<string, unknown>): WaterLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    logged_at: String(row.logged_at),
    amount_ml: toNum(row.amount_ml),
    beverage_type: (row.beverage_type as WaterLog["beverage_type"]) ?? "water",
    caffeine_mg: toNum(row.caffeine_mg),
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listMeals(
  userId: string,
  opts: { startDate?: string; endDate?: string; limit?: number } = {}
): Promise<Meal[]> {
  const mealRows = await findMany<Record<string, unknown>>("meals", userId, {
    gte: opts.startDate ? { meal_date: opts.startDate } : undefined,
    lte: opts.endDate ? { meal_date: opts.endDate } : undefined,
    orderBy: [
      { column: "meal_date", ascending: false },
      { column: "logged_at", ascending: false },
    ],
    limit: opts.limit,
  });

  if (mealRows.length === 0) return [];
  const mealIds = mealRows.map((m) => String(m.id));
  const itemRows = await findMany<Record<string, unknown>>("food_items", userId, {
    in: { meal_id: mealIds },
    orderBy: [{ column: "created_at", ascending: true }],
  });

  const itemsByMeal = new Map<string, FoodItem[]>();
  for (const r of itemRows) {
    const item = mapFoodItem(r);
    const list = itemsByMeal.get(item.meal_id) ?? [];
    list.push(item);
    itemsByMeal.set(item.meal_id, list);
  }

  return mealRows.map((m) => ({
    id: String(m.id),
    user_id: String(m.user_id),
    meal_date: String(m.meal_date),
    logged_at: String(m.logged_at),
    category: m.category as MealCategory,
    title: m.title ? String(m.title) : null,
    notes: m.notes ? String(m.notes) : null,
    source: (m.source as Meal["source"]) ?? "manual",
    is_estimate: Boolean(m.is_estimate ?? false),
    is_demo: Boolean(m.is_demo ?? false),
    items: itemsByMeal.get(String(m.id)) ?? [],
    created_at: String(m.created_at),
    updated_at: String(m.updated_at),
  }));
}

export async function createMeal(
  userId: string,
  input: {
    meal_date: string;
    logged_at?: string;
    category: MealCategory;
    title?: string | null;
    notes?: string | null;
    source?: "manual" | "search" | "ai_photo" | "ai_nl";
    is_estimate?: boolean;
    is_demo?: boolean;
    items: Array<{
      food_database_id?: string | null;
      name: string;
      quantity: number;
      unit: string;
      serving_size?: string | null;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
      fibre_g?: number | null;
      sugar_g?: number | null;
      sodium_mg?: number | null;
      caffeine_mg?: number | null;
      micronutrients?: Record<string, number>;
      is_estimate?: boolean;
      confidence?: "high" | "medium" | "low" | null;
    }>;
  }
): Promise<Meal> {
  const mealRow = await insertOne<Record<string, unknown>>("meals", userId, {
    meal_date: input.meal_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    category: input.category,
    title: input.title ?? null,
    notes: input.notes ?? null,
    source: input.source ?? "manual",
    is_estimate: Boolean(input.is_estimate || input.items.some((i) => i.is_estimate)),
    is_demo: input.is_demo ?? false,
  });

  const mealId = String(mealRow.id);
  const itemRows = await insertMany<Record<string, unknown>>(
    "food_items",
    userId,
    input.items.map((item) => ({
      meal_id: mealId,
      food_database_id: item.food_database_id ?? null,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      serving_size: item.serving_size ?? null,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      fibre_g: item.fibre_g ?? null,
      sugar_g: item.sugar_g ?? null,
      sodium_mg: item.sodium_mg ?? null,
      caffeine_mg: item.caffeine_mg ?? null,
      micronutrients: item.micronutrients ?? {},
      is_estimate: Boolean(item.is_estimate),
      confidence: item.confidence ?? null,
    }))
  );

  // Increment usage count on linked food_database items owned by the user
  for (const item of input.items) {
    if (item.food_database_id) {
      const dbFood = await findById<Record<string, unknown>>(
        "food_database",
        userId,
        item.food_database_id
      );
      if (dbFood) {
        await updateById("food_database", userId, item.food_database_id, {
          use_count: toNum(dbFood.use_count) + 1,
          last_used_at: new Date().toISOString(),
        });
      }
    }
  }

  return {
    id: mealId,
    user_id: String(mealRow.user_id),
    meal_date: String(mealRow.meal_date),
    logged_at: String(mealRow.logged_at),
    category: mealRow.category as MealCategory,
    title: mealRow.title ? String(mealRow.title) : null,
    notes: mealRow.notes ? String(mealRow.notes) : null,
    source: (mealRow.source as Meal["source"]) ?? "manual",
    is_estimate: Boolean(mealRow.is_estimate ?? false),
    is_demo: Boolean(mealRow.is_demo ?? false),
    items: itemRows.map(mapFoodItem),
    created_at: String(mealRow.created_at),
    updated_at: String(mealRow.updated_at),
  };
}

export async function updateMeal(
  userId: string,
  mealId: string,
  input: {
    meal_date?: string;
    logged_at?: string;
    category?: MealCategory;
    title?: string | null;
    notes?: string | null;
    is_estimate?: boolean;
    items?: Array<{
      food_database_id?: string | null;
      name: string;
      quantity: number;
      unit: string;
      serving_size?: string | null;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
      fibre_g?: number | null;
      sugar_g?: number | null;
      sodium_mg?: number | null;
      caffeine_mg?: number | null;
      micronutrients?: Record<string, number>;
      is_estimate?: boolean;
      confidence?: "high" | "medium" | "low" | null;
    }>;
  }
): Promise<Meal | null> {
  const existing = await findById<Record<string, unknown>>("meals", userId, mealId);
  if (!existing) return null;

  const { items, ...mealFields } = input;
  if (Object.keys(mealFields).length > 0) {
    await updateById("meals", userId, mealId, mealFields);
  }
  if (items) {
    await deleteWhere("food_items", userId, { meal_id: mealId });
    await insertMany(
      "food_items",
      userId,
      items.map((item) => ({
        meal_id: mealId,
        food_database_id: item.food_database_id ?? null,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        serving_size: item.serving_size ?? null,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
        fibre_g: item.fibre_g ?? null,
        sugar_g: item.sugar_g ?? null,
        sodium_mg: item.sodium_mg ?? null,
        caffeine_mg: item.caffeine_mg ?? null,
        micronutrients: item.micronutrients ?? {},
        is_estimate: Boolean(item.is_estimate),
        confidence: item.confidence ?? null,
      }))
    );
  }

  const meals = await listMeals(userId, {});
  return meals.find((m) => m.id === mealId) ?? null;
}

export async function deleteMeal(userId: string, mealId: string): Promise<boolean> {
  return deleteById("meals", userId, mealId);
}

export async function ensureBaselineFoodCatalog(): Promise<void> {
  if (isSupabaseConfigured()) {
    const client = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    const { data } = await client.from("food_database").select("id").is("user_id", null).limit(1);
    if (!data || data.length === 0) {
      // Only admin client can insert user_id IS NULL rows past RLS
      const admin = createSupabaseAdminClient();
      if (admin) {
        await admin.from("food_database").insert(BASELINE_FOODS.map((f) => ({ ...f, user_id: null })));
      }
    }
    return;
  }

  const exec = await getPgExecutor();
  const { rows } = await exec.query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM food_database WHERE user_id IS NULL"
  );
  if (Number(rows[0]?.cnt ?? 0) === 0) {
    for (const f of BASELINE_FOODS) {
      await insertOne("food_database", null, { ...f, user_id: null });
    }
  }
}

export async function searchFoodCatalog(
  userId: string,
  query: string
): Promise<FoodDatabaseItem[]> {
  await ensureBaselineFoodCatalog();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let q = supabase
      .from("food_database")
      .select("*")
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .order("is_favourite", { ascending: false })
      .order("use_count", { ascending: false })
      .limit(50);
    if (query.trim()) {
      q = q.ilike("name", `%${query.trim()}%`);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => mapFoodDb(r as Record<string, unknown>));
  }

  const exec = await getPgExecutor();
  const trimmed = query.trim();
  const sql = trimmed
    ? `SELECT * FROM food_database WHERE (user_id IS NULL OR user_id = $1) AND name ILIKE $2 ORDER BY is_favourite DESC, use_count DESC, name ASC LIMIT 50`
    : `SELECT * FROM food_database WHERE (user_id IS NULL OR user_id = $1) ORDER BY is_favourite DESC, use_count DESC, name ASC LIMIT 50`;
  const params = trimmed ? [userId, `%${trimmed}%`] : [userId];
  const { rows } = await exec.query<Record<string, unknown>>(sql, params);
  return rows.map(mapFoodDb);
}

export async function createCustomFood(
  userId: string,
  input: Omit<FoodDatabaseItem, "id" | "user_id" | "use_count" | "last_used_at" | "micronutrients">
): Promise<FoodDatabaseItem> {
  const row = await insertOne<Record<string, unknown>>("food_database", userId, {
    ...input,
    micronutrients: {},
  });
  return mapFoodDb(row);
}

export async function toggleFoodFavourite(
  userId: string,
  id: string,
  is_favourite: boolean
): Promise<FoodDatabaseItem | null> {
  const row = await updateById<Record<string, unknown>>("food_database", userId, id, { is_favourite });
  return row ? mapFoodDb(row) : null;
}

export async function listWaterLogs(
  userId: string,
  opts: { startDate?: string; endDate?: string } = {}
): Promise<WaterLog[]> {
  const rows = await findMany<Record<string, unknown>>("water_logs", userId, {
    gte: opts.startDate ? { log_date: opts.startDate } : undefined,
    lte: opts.endDate ? { log_date: opts.endDate } : undefined,
    orderBy: [
      { column: "log_date", ascending: false },
      { column: "logged_at", ascending: false },
    ],
  });
  return rows.map(mapWater);
}

export async function createWaterLog(
  userId: string,
  input: {
    log_date: string;
    logged_at?: string;
    amount_ml: number;
    beverage_type?: "water" | "tea" | "coffee" | "electrolytes" | "other";
    caffeine_mg?: number;
    notes?: string | null;
    is_demo?: boolean;
  }
): Promise<WaterLog> {
  const row = await insertOne<Record<string, unknown>>("water_logs", userId, {
    log_date: input.log_date,
    logged_at: input.logged_at ?? new Date().toISOString(),
    amount_ml: input.amount_ml,
    beverage_type: input.beverage_type ?? "water",
    caffeine_mg: input.caffeine_mg ?? 0,
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapWater(row);
}

export async function deleteWaterLog(userId: string, id: string): Promise<boolean> {
  return deleteById("water_logs", userId, id);
}
