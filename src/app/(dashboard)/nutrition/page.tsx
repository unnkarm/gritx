import { requireUser } from "@/lib/auth/session";
import { listMeals, listWaterLogs, searchFoodCatalog } from "@/lib/services/nutrition";
import { NutritionModule } from "@/components/nutrition/NutritionModule";

export const dynamic = "force-dynamic";

export default async function NutritionPage() {
  const user = await requireUser();
  const [meals, water, foods] = await Promise.all([
    listMeals(user.id),
    listWaterLogs(user.id),
    searchFoodCatalog(user.id, ""),
  ]);
  return <NutritionModule initialMeals={meals} initialWater={water} initialFoods={foods} />;
}
