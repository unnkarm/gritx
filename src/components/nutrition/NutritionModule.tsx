"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Camera, Droplets, Plus, Search, Star, Trash2, Upload } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  ProgressBar,
  Select,
  SectionHeading,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { MonochromeBarChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import { addDaysToDateKey, getDateKeyInTimezone, getTimeInTimezone } from "@/lib/utils/dates";
import { formatFluidVolume } from "@/lib/utils/units";
import type { FoodDatabaseItem, Meal, MealCategory, WaterLog } from "@/types/grit";

interface DraftFoodItem {
  food_database_id?: string | null;
  name: string;
  quantity: number;
  unit: string;
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number;
  sodium_mg: number;
  caffeine_mg: number;
  is_estimate: boolean;
  confidence: "high" | "medium" | "low" | null;
}

const emptyItem = (): DraftFoodItem => ({
  name: "",
  quantity: 1,
  unit: "serving",
  serving_size: "1 serving",
  calories: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
  fibre_g: 0,
  sugar_g: 0,
  sodium_mg: 0,
  caffeine_mg: 0,
  is_estimate: false,
  confidence: null,
});

export function NutritionModule({
  initialMeals,
  initialWater,
  initialFoods,
}: {
  initialMeals: Meal[];
  initialWater: WaterLog[];
  initialFoods: FoodDatabaseItem[];
}) {
  const { preferences, goals } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [meals, setMeals] = useState<Meal[]>(initialMeals);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>(initialWater);
  const [catalog, setCatalog] = useState<FoodDatabaseItem[]>(initialFoods);
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Meal composer modal
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [composerTab, setComposerTab] = useState<"manual" | "search" | "photo">("manual");
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [mealCategory, setMealCategory] = useState<MealCategory>("breakfast");
  const [mealTitle, setMealTitle] = useState("");
  const [mealNotes, setMealNotes] = useState("");
  const [mealSource, setMealSource] = useState<Meal["source"]>("manual");
  const [draftItems, setDraftItems] = useState<DraftFoodItem[]>([emptyItem()]);

  // Photo analysis state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoNote, setPhotoNote] = useState("");
  const [photoDisclaimer, setPhotoDisclaimer] = useState<string | null>(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);

  // Custom water form
  const [customWaterMl, setCustomWaterMl] = useState("300");
  const [waterBev, setWaterBev] = useState<WaterLog["beverage_type"]>("water");
  const [waterCaff, setWaterCaff] = useState("0");

  // Delete confirmation
  const [deleteMealTarget, setDeleteMealTarget] = useState<Meal | null>(null);

  const refresh = useCallback(async () => {
    const [mRes, wRes, fRes] = await Promise.all([
      fetch("/api/nutrition/meals"),
      fetch("/api/nutrition/water"),
      fetch(`/api/nutrition/foods?q=${encodeURIComponent(searchQuery)}`),
    ]);
    if (mRes.ok) setMeals((await mRes.json()).meals);
    if (wRes.ok) setWaterLogs((await wRes.json()).logs);
    if (fRes.ok) setCatalog((await fRes.json()).foods);
  }, [searchQuery]);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/nutrition/foods?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) setCatalog((await res.json()).foods);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const dayMeals = useMemo(
    () => meals.filter((m) => m.meal_date === selectedDate),
    [meals, selectedDate]
  );

  const dayWater = useMemo(
    () => waterLogs.filter((w) => w.log_date === selectedDate),
    [waterLogs, selectedDate]
  );

  const dayTotals = useMemo(() => {
    const totals = {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      caffeine: 0,
      waterMl: 0,
    };
    for (const m of dayMeals) {
      for (const i of m.items) {
        totals.calories += i.calories;
        totals.protein += i.protein_g;
        totals.carbs += i.carbs_g;
        totals.fat += i.fat_g;
        totals.fibre += i.fibre_g ?? 0;
        totals.caffeine += i.caffeine_mg ?? 0;
      }
    }
    for (const w of dayWater) {
      totals.waterMl += w.amount_ml;
      totals.caffeine += w.caffeine_mg;
    }
    return totals;
  }, [dayMeals, dayWater]);

  const trendData = useMemo(() => {
    const days: Array<{ date: string; calories: number; protein: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysToDateKey(selectedDate, -i);
      const dm = meals.filter((m) => m.meal_date === d);
      const cals = dm.reduce((s, m) => s + m.items.reduce((a, x) => a + x.calories, 0), 0);
      const prot = dm.reduce((s, m) => s + m.items.reduce((a, x) => a + x.protein_g, 0), 0);
      days.push({
        date: d.slice(5),
        calories: Math.round(cals),
        protein: Math.round(prot),
      });
    }
    return days;
  }, [meals, selectedDate]);

  const frequentFoods = useMemo(
    () => catalog.filter((f) => f.use_count > 0 || f.is_favourite).slice(0, 6),
    [catalog]
  );

  const openMealModal = (tab: "manual" | "search" | "photo", meal?: Meal) => {
    setError(null);
    setPhotoDisclaimer(null);
    setPhotoFile(null);
    setComposerTab(tab);
    if (meal) {
      setEditingMeal(meal);
      setMealCategory(meal.category);
      setMealTitle(meal.title ?? "");
      setMealNotes(meal.notes ?? "");
      setMealSource(meal.source);
      setDraftItems(
        meal.items.map((i) => ({
          food_database_id: i.food_database_id,
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          serving_size: i.serving_size ?? "",
          calories: i.calories,
          protein_g: i.protein_g,
          carbs_g: i.carbs_g,
          fat_g: i.fat_g,
          fibre_g: i.fibre_g ?? 0,
          sugar_g: i.sugar_g ?? 0,
          sodium_mg: i.sodium_mg ?? 0,
          caffeine_mg: i.caffeine_mg ?? 0,
          is_estimate: i.is_estimate,
          confidence: i.confidence,
        }))
      );
    } else {
      setEditingMeal(null);
      setMealCategory("lunch");
      setMealTitle("");
      setMealNotes("");
      setMealSource(tab === "photo" ? "ai_photo" : tab === "search" ? "search" : "manual");
      setDraftItems(tab === "manual" ? [emptyItem()] : []);
    }
    setMealModalOpen(true);
  };

  const addCatalogFoodToDraft = (food: FoodDatabaseItem) => {
    setDraftItems((prev) => [
      ...prev.filter((i) => i.name.trim() !== ""),
      {
        food_database_id: food.id,
        name: food.name,
        quantity: food.serving_quantity,
        unit: food.serving_unit,
        serving_size: food.serving_size,
        calories: food.calories,
        protein_g: food.protein_g,
        carbs_g: food.carbs_g,
        fat_g: food.fat_g,
        fibre_g: food.fibre_g ?? 0,
        sugar_g: food.sugar_g ?? 0,
        sodium_mg: food.sodium_mg ?? 0,
        caffeine_mg: food.caffeine_mg ?? 0,
        is_estimate: false,
        confidence: null,
      },
    ]);
    setMealSource("search");
  };

  const handleAnalyzePhoto = async () => {
    if (!photoFile) return;
    setAnalyzingPhoto(true);
    setError(null);
    setPhotoDisclaimer(null);
    try {
      const fd = new FormData();
      fd.append("image", photoFile);
      if (photoNote.trim()) fd.append("note", photoNote.trim());
      const res = await fetch("/api/ai/food-photo", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Image analysis failed.");

      const foods = (data.analysis?.foods ?? []) as Array<{
        name: string;
        estimated_quantity: number;
        unit: string;
        estimated_calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fibre_g?: number;
        caffeine_mg?: number;
        confidence: "high" | "medium" | "low";
      }>;

      setDraftItems(
        foods.map((f) => ({
          name: f.name,
          quantity: f.estimated_quantity,
          unit: f.unit,
          serving_size: `${f.estimated_quantity} ${f.unit}`,
          calories: f.estimated_calories,
          protein_g: f.protein_g,
          carbs_g: f.carbs_g,
          fat_g: f.fat_g,
          fibre_g: f.fibre_g ?? 0,
          sugar_g: 0,
          sodium_mg: 0,
          caffeine_mg: f.caffeine_mg ?? 0,
          is_estimate: true,
          confidence: f.confidence,
        }))
      );
      setMealSource("ai_photo");
      setMealNotes(data.analysis?.notes || "Visual estimate from food photograph.");
      setPhotoDisclaimer(
        data.disclaimer || "AI nutrition values are visual estimates. Verify and adjust before saving."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze photo.");
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const handleSaveMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = draftItems.filter((i) => i.name.trim().length > 0);
    if (validItems.length === 0) {
      setError("Add at least one food item before saving.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload = {
        meal_date: selectedDate,
        category: mealCategory,
        title: mealTitle.trim() || null,
        notes: mealNotes.trim() || null,
        source: mealSource,
        is_estimate: validItems.some((i) => i.is_estimate),
        items: validItems,
      };
      const res = await fetch(
        editingMeal ? `/api/nutrition/meals/${editingMeal.id}` : "/api/nutrition/meals",
        {
          method: editingMeal ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save meal.");
      setMealModalOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save meal.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogWater = async (
    amountMl: number,
    bev: WaterLog["beverage_type"] = "water",
    caff = 0
  ) => {
    setBusy(true);
    try {
      await fetch("/api/nutrition/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_date: selectedDate,
          amount_ml: amountMl,
          beverage_type: bev,
          caffeine_mg: caff,
        }),
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteWater = async (id: string) => {
    await fetch(`/api/nutrition/water/${id}`, { method: "DELETE" });
    await refresh();
  };

  const handleDeleteMeal = async () => {
    if (!deleteMealTarget) return;
    setBusy(true);
    try {
      await fetch(`/api/nutrition/meals/${deleteMealTarget.id}`, { method: "DELETE" });
      setDeleteMealTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Nutrition"
        subtitle="Meals, macros, hydration, caffeine, and optional photo-based estimation."
        action={
          <>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="h-9 px-3 rounded-[4px] bg-[var(--surface-1)] border border-[var(--border)] font-mono-ui text-xs text-[var(--text-1)]"
            />
            <Button onClick={() => openMealModal("search")}>
              <Search className="w-3.5 h-3.5" />
              Search Foods
            </Button>
            <Button onClick={() => openMealModal("photo")}>
              <Camera className="w-3.5 h-3.5" />
              Photo Estimate
            </Button>
            <Button variant="primary" onClick={() => openMealModal("manual")}>
              <Plus className="w-3.5 h-3.5" />
              Log Meal
            </Button>
          </>
        }
      />

      {/* Daily Totals + Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">Daily Intake ({selectedDate})</h3>
            <span className="font-mono-ui text-xs text-[var(--text-muted)]">
              {Math.round(dayTotals.caffeine)} mg caffeine
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-2">
            <div className="border border-[var(--border)] p-3 rounded-[4px]">
              <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                Calories
              </div>
              <div className="font-mono-ui text-xl mt-1">{Math.round(dayTotals.calories)}</div>
            </div>
            <div className="border border-[var(--border)] p-3 rounded-[4px]">
              <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                Protein
              </div>
              <div className="font-mono-ui text-xl mt-1">{dayTotals.protein.toFixed(1)}g</div>
            </div>
            <div className="border border-[var(--border)] p-3 rounded-[4px]">
              <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                Carbs
              </div>
              <div className="font-mono-ui text-xl mt-1">{dayTotals.carbs.toFixed(1)}g</div>
            </div>
            <div className="border border-[var(--border)] p-3 rounded-[4px]">
              <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                Fat
              </div>
              <div className="font-mono-ui text-xl mt-1">{dayTotals.fat.toFixed(1)}g</div>
            </div>
          </div>

          <div className="space-y-3">
            <ProgressBar
              label="Calories"
              value={dayTotals.calories}
              max={goals.calories_target}
              valueText={
                goals.calories_target
                  ? `${Math.round(dayTotals.calories)} / ${goals.calories_target} kcal`
                  : `${Math.round(dayTotals.calories)} kcal`
              }
            />
            <ProgressBar
              label="Protein"
              value={dayTotals.protein}
              max={goals.protein_g_target}
              valueText={
                goals.protein_g_target
                  ? `${dayTotals.protein.toFixed(1)} / ${goals.protein_g_target} g`
                  : `${dayTotals.protein.toFixed(1)} g`
              }
            />
            <ProgressBar
              label="Carbohydrates"
              value={dayTotals.carbs}
              max={goals.carbs_g_target}
              valueText={
                goals.carbs_g_target
                  ? `${dayTotals.carbs.toFixed(1)} / ${goals.carbs_g_target} g`
                  : `${dayTotals.carbs.toFixed(1)} g`
              }
            />
            <ProgressBar
              label="Fat"
              value={dayTotals.fat}
              max={goals.fat_g_target}
              valueText={
                goals.fat_g_target
                  ? `${dayTotals.fat.toFixed(1)} / ${goals.fat_g_target} g`
                  : `${dayTotals.fat.toFixed(1)} g`
              }
            />
            <ProgressBar
              label="Fibre"
              value={dayTotals.fibre}
              max={goals.fibre_g_target}
              valueText={
                goals.fibre_g_target
                  ? `${dayTotals.fibre.toFixed(1)} / ${goals.fibre_g_target} g`
                  : `${dayTotals.fibre.toFixed(1)} g`
              }
            />
          </div>
        </Surface>

        {/* Hydration Panel */}
        <Surface className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[var(--text-2)]" />
              <h3 className="font-display text-lg font-light">Hydration</h3>
            </div>
            <span className="font-mono-ui text-sm">
              {formatFluidVolume(dayTotals.waterMl, preferences.unit_system)}
            </span>
          </div>

          <ProgressBar
            label="Daily Water Goal"
            value={dayTotals.waterMl}
            max={goals.water_ml_target}
            valueText={
              goals.water_ml_target
                ? `${Math.round(dayTotals.waterMl)} / ${goals.water_ml_target} ml`
                : `${Math.round(dayTotals.waterMl)} ml`
            }
          />

          <div className="grid grid-cols-3 gap-2">
            {[150, 250, 500].map((ml) => (
              <Button
                key={ml}
                size="sm"
                onClick={() => handleLogWater(ml, "water", 0)}
                disabled={busy}
              >
                +{ml} ml
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <Input
              type="number"
              placeholder="ml"
              value={customWaterMl}
              onChange={(e) => setCustomWaterMl(e.target.value)}
            />
            <Select
              value={waterBev}
              onChange={(e) => {
                const v = e.target.value as WaterLog["beverage_type"];
                setWaterBev(v);
                setWaterCaff(v === "coffee" ? "95" : v === "tea" ? "40" : "0");
              }}
            >
              <option value="water">Water</option>
              <option value="coffee">Coffee</option>
              <option value="tea">Tea</option>
              <option value="electrolytes">Electrolytes</option>
              <option value="other">Other</option>
            </Select>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                handleLogWater(Number(customWaterMl) || 250, waterBev, Number(waterCaff) || 0)
              }
              disabled={busy}
            >
              Add
            </Button>
          </div>

          {dayWater.length > 0 ? (
            <div className="divide-y divide-[var(--border)] max-h-40 overflow-y-auto pt-2">
              {dayWater.map((w) => (
                <div key={w.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono-ui text-[var(--text-1)]">{w.amount_ml} ml</span>{" "}
                    <span className="text-[var(--text-2)]">{w.beverage_type}</span>
                    {w.caffeine_mg > 0 ? (
                      <span className="font-mono-ui text-[var(--text-muted)]">
                        {" "}
                        · {w.caffeine_mg}mg caffeine
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWater(w.id)}
                    aria-label="Delete hydration entry"
                    className="text-[var(--text-muted)] hover:text-[var(--text-1)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </Surface>
      </div>

      {/* 7-Day Nutrition Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-5 space-y-3">
          <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
            7-Day Calories (kcal)
          </div>
          <MonochromeBarChart
            data={trendData}
            xKey="date"
            yKey="calories"
            name="Calories"
            unit=" kcal"
          />
        </Surface>
        <Surface className="p-5 space-y-3">
          <div className="font-mono-ui text-xs uppercase tracking-[0.08em] text-[var(--text-2)]">
            7-Day Protein (g)
          </div>
          <MonochromeBarChart
            data={trendData}
            xKey="date"
            yKey="protein"
            name="Protein"
            unit=" g"
          />
        </Surface>
      </div>

      {/* Logged Meals for Selected Date */}
      <Surface className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="font-display text-lg font-light">Meals on {selectedDate}</h3>
          <span className="font-mono-ui text-xs text-[var(--text-muted)]">
            {dayMeals.length} meals
          </span>
        </div>

        {dayMeals.length === 0 ? (
          <EmptyState
            title="No meals recorded for this date"
            description="Log a meal manually, search the food catalog, or upload a meal photo for editable Gemini estimates."
            action={
              <Button variant="primary" size="sm" onClick={() => openMealModal("manual")}>
                Add Meal
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {dayMeals.map((meal) => {
              const mealCals = Math.round(meal.items.reduce((s, i) => s + i.calories, 0));
              const mealProt = meal.items.reduce((s, i) => s + i.protein_g, 0).toFixed(1);
              return (
                <div
                  key={meal.id}
                  className="border border-[var(--border)] rounded-[4px] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-ui text-xs uppercase tracking-[0.08em]">
                        {meal.category}
                      </span>
                      <span className="font-mono-ui text-xs text-[var(--text-muted)]">
                        {getTimeInTimezone(
                          meal.logged_at,
                          tz,
                          preferences.regional_format
                        )}
                      </span>
                      {meal.title ? (
                        <span className="text-sm font-medium">{meal.title}</span>
                      ) : null}
                      {meal.is_estimate || meal.items.some((item) => item.is_estimate) ? (
                        <Badge>Estimate · review values</Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-ui text-xs text-[var(--text-2)]">
                        {mealCals} kcal · {mealProt}g protein
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openMealModal("manual", meal)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteMealTarget(meal)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {meal.items.map((item) => (
                      <div
                        key={item.id}
                        className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="text-[var(--text-1)]">{item.name}</span>{" "}
                          <span className="font-mono-ui text-[var(--text-muted)]">
                            ({item.quantity} {item.unit})
                          </span>
                          {item.is_estimate && item.confidence ? (
                            <span className="font-mono-ui text-[10px] text-[var(--text-muted)] ml-2">
                              [{item.confidence} confidence est.]
                            </span>
                          ) : null}
                        </div>
                        <div className="font-mono-ui text-[var(--text-2)]">
                          {Math.round(item.calories)} kcal · P {item.protein_g}g · C {item.carbs_g}g
                          · F {item.fat_g}g
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Surface>

      {/* Meal Composer Modal */}
      <Modal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title={editingMeal ? "Edit Meal" : "Log Meal"}
        subtitle="Combine manual entry, food search, or editable AI photo estimation."
        maxWidth="max-w-3xl"
      >
        <div className="flex flex-wrap gap-1 border-b border-[var(--border)] pb-3 mb-4">
          {(
            [
              { id: "manual", label: "Manual Entry" },
              { id: "search", label: "Food Search & Favourites" },
              { id: "photo", label: "Photo Analysis (Gemini)" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setComposerTab(t.id)}
              className={`px-3 py-1.5 rounded-[4px] font-mono-ui text-xs border cursor-pointer ${
                composerTab === t.id
                  ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-2)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error ? (
          <div className="mb-4 border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs">
            {error}
          </div>
        ) : null}

        {composerTab === "search" ? (
          <div className="space-y-4 mb-5 border-b border-[var(--border)] pb-5">
            <div className="flex gap-2">
              <Input
                placeholder="Search foods (e.g. oats, eggs, chicken, rice)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            {frequentFoods.length > 0 && !searchQuery ? (
              <div className="space-y-1.5">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  Frequent &amp; Favourites
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {frequentFoods.map((f) => (
                    <Button
                      key={f.id}
                      type="button"
                      size="sm"
                      onClick={() => addCatalogFoodToDraft(f)}
                    >
                      <Star className="w-3 h-3" />
                      {f.name}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="max-h-48 overflow-y-auto divide-y divide-[var(--border)] border border-[var(--border)] rounded-[4px]">
              {catalog.map((f) => (
                <div
                  key={f.id}
                  className="px-3 py-2 flex items-center justify-between gap-3 text-xs hover:bg-[var(--surface-2)]"
                >
                  <div>
                    <div className="text-[var(--text-1)] font-medium">{f.name}</div>
                    <div className="font-mono-ui text-[10px] text-[var(--text-muted)]">
                      {f.serving_size} · {f.calories} kcal · P {f.protein_g}g · C {f.carbs_g}g · F{" "}
                      {f.fat_g}g
                    </div>
                  </div>
                  <Button type="button" size="sm" onClick={() => addCatalogFoodToDraft(f)}>
                    + Add
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {composerTab === "photo" ? (
          <div className="space-y-4 mb-5 border-b border-[var(--border)] pb-5">
            <div className="border border-dashed border-[var(--border-strong)] p-4 rounded-[4px] space-y-3">
              <FieldLabel>Upload Meal Photograph</FieldLabel>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-[var(--text-2)]"
              />
              <Input
                placeholder="Optional context (e.g. 'cooked with 1 tbsp olive oil')"
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!photoFile || analyzingPhoto}
                onClick={handleAnalyzePhoto}
              >
                <Upload className="w-3.5 h-3.5" />
                {analyzingPhoto ? "Analyzing with Gemini..." : "Analyze Photo"}
              </Button>
            </div>
            {photoDisclaimer ? (
              <div className="border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-2)]">
                {photoDisclaimer}
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleSaveMeal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={mealCategory}
                onChange={(e) => setMealCategory(e.target.value as MealCategory)}
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snacks">Snacks</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Meal Label (optional)</FieldLabel>
              <Input
                placeholder="e.g. Post-workout bowl"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <FieldLabel>Food Items ({draftItems.length})</FieldLabel>
              <Button
                type="button"
                size="sm"
                onClick={() => setDraftItems((prev) => [...prev, emptyItem()])}
              >
                + Add Row
              </Button>
            </div>

            {draftItems.map((item, idx) => (
              <div
                key={idx}
                className="border border-[var(--border)] p-3 rounded-[4px] space-y-2.5 bg-[var(--bg)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <Input
                    placeholder="Food name"
                    required
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draftItems];
                      next[idx] = { ...item, name: e.target.value };
                      setDraftItems(next);
                    }}
                  />
                  {item.is_estimate ? (
                    <Badge>{item.confidence || "est"}</Badge>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setDraftItems((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  <div>
                    <FieldLabel>Qty</FieldLabel>
                    <Input
                      type="number"
                      step="0.1"
                      value={item.quantity}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, quantity: Number(e.target.value) };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>Unit</FieldLabel>
                    <Input
                      value={item.unit}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, unit: e.target.value };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>kcal</FieldLabel>
                    <Input
                      type="number"
                      value={item.calories}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, calories: Number(e.target.value) };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>Prot (g)</FieldLabel>
                    <Input
                      type="number"
                      step="0.1"
                      value={item.protein_g}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, protein_g: Number(e.target.value) };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>Carb (g)</FieldLabel>
                    <Input
                      type="number"
                      step="0.1"
                      value={item.carbs_g}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, carbs_g: Number(e.target.value) };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel>Fat (g)</FieldLabel>
                    <Input
                      type="number"
                      step="0.1"
                      value={item.fat_g}
                      onChange={(e) => {
                        const next = [...draftItems];
                        next[idx] = { ...item, fat_g: Number(e.target.value) };
                        setDraftItems(next);
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div>
            <FieldLabel>Notes</FieldLabel>
            <Textarea
              rows={2}
              value={mealNotes}
              onChange={(e) => setMealNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMealModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving..." : editingMeal ? "Update Meal" : "Confirm & Save Meal"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteMealTarget)}
        title="Delete meal"
        message={`Delete this ${deleteMealTarget?.category ?? "meal"} entry from ${deleteMealTarget?.meal_date}?`}
        onCancel={() => setDeleteMealTarget(null)}
        onConfirm={handleDeleteMeal}
        busy={busy}
      />
    </div>
  );
}
