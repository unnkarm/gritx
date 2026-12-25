import { withAuth, jsonOk } from "@/lib/utils/api";
import { clearDemoDataForUser } from "@/lib/services/data-management";
import { getUserSettings } from "@/lib/services/settings";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";
import { createSleepRecord } from "@/lib/services/sleep";
import { createMeal, createWaterLog } from "@/lib/services/nutrition";
import { createActivity } from "@/lib/services/activity";
import {
  createEnergyLog,
  createJournalEntry,
  createMoodLog,
  createStressLog,
} from "@/lib/services/mind";
import { createBodyMetric, createRecoveryLog } from "@/lib/services/recovery";
import { createHabit, toggleHabitCompletion } from "@/lib/services/habits";

export async function POST() {
  return withAuth(async (user) => {
    await clearDemoDataForUser(user.id);
    const settings = await getUserSettings(user.id);
    const todayKey = getDateKeyInTimezone(new Date(), settings.preferences.timezone || "UTC");

    const habitA = await createHabit(user.id, {
      name: "Morning sunlight (15m)",
      description: "Step outside within 30 minutes of waking",
      category: "recovery",
      frequency: "daily",
      is_demo: true,
    });
    const habitB = await createHabit(user.id, {
      name: "Read 20 pages",
      category: "mind",
      frequency: "daily",
      is_demo: true,
    });

    // Generate 10 days of isolated demo entries (is_demo = true)
    for (let offset = 9; offset >= 0; offset--) {
      const dateKey = addDaysToDateKey(todayKey, -offset);
      const prevKey = addDaysToDateKey(dateKey, -1);
      const goodNight = offset % 3 !== 0;

      const bedHour = goodNight ? "23:00" : "00:30";
      const bedDate = goodNight ? prevKey : dateKey;
      const wakeHour = goodNight ? "07:05" : "06:20";

      await createSleepRecord(user.id, {
        record_date: dateKey,
        bedtime: `${bedDate}T${bedHour}:00.000Z`,
        wake_time: `${dateKey}T${wakeHour}:00.000Z`,
        sleep_latency_minutes: goodNight ? 12 : 28,
        awakenings_count: goodNight ? 0 : 2,
        sleep_quality: goodNight ? 8 : 5,
        morning_freshness: goodNight ? 8 : 5,
        disturbances: goodNight ? [] : ["late screen time"],
        source: "manual",
        is_demo: true,
      });

      await createMeal(user.id, {
        meal_date: dateKey,
        logged_at: `${dateKey}T08:15:00.000Z`,
        category: "breakfast",
        title: "Eggs & sourdough",
        source: "manual",
        is_demo: true,
        items: [
          {
            name: "Whole Egg (large)",
            quantity: 3,
            unit: "egg",
            calories: 216,
            protein_g: 18.9,
            carbs_g: 1.2,
            fat_g: 14.4,
            fibre_g: 0,
            caffeine_mg: 0,
          },
          {
            name: "Sourdough Toast",
            quantity: 2,
            unit: "slice",
            calories: 240,
            protein_g: 8.4,
            carbs_g: 46,
            fat_g: 1.6,
            fibre_g: 2.6,
            caffeine_mg: 0,
          },
        ],
      });

      await createMeal(user.id, {
        meal_date: dateKey,
        logged_at: `${dateKey}T13:10:00.000Z`,
        category: "lunch",
        title: "Chicken & rice bowl",
        source: "manual",
        is_demo: true,
        items: [
          {
            name: "Chicken Breast (cooked)",
            quantity: 180,
            unit: "g",
            calories: 297,
            protein_g: 55.8,
            carbs_g: 0,
            fat_g: 6.5,
            fibre_g: 0,
            caffeine_mg: 0,
          },
          {
            name: "White Rice (cooked)",
            quantity: 200,
            unit: "g",
            calories: 260,
            protein_g: 5.3,
            carbs_g: 56.4,
            fat_g: 0.5,
            fibre_g: 0.8,
            caffeine_mg: 0,
          },
        ],
      });

      await createWaterLog(user.id, {
        log_date: dateKey,
        logged_at: `${dateKey}T09:00:00.000Z`,
        amount_ml: goodNight ? 240 : 480,
        beverage_type: "coffee",
        caffeine_mg: goodNight ? 95 : 190,
        is_demo: true,
      });

      await createWaterLog(user.id, {
        log_date: dateKey,
        logged_at: `${dateKey}T14:30:00.000Z`,
        amount_ml: goodNight ? 2000 : 1250,
        beverage_type: "water",
        caffeine_mg: 0,
        is_demo: true,
      });

      await createActivity(user.id, {
        activity_date: dateKey,
        start_time: `${dateKey}T17:30:00.000Z`,
        activity_type: offset % 2 === 0 ? "strength_training" : "running",
        title: offset % 2 === 0 ? "Upper body session" : "Zone 2 run",
        duration_minutes: offset % 2 === 0 ? 55 : 35,
        distance_km: offset % 2 === 0 ? null : 5.4,
        steps: offset % 2 === 0 ? 7400 : 10800,
        intensity: "moderate",
        is_demo: true,
      });

      await createMoodLog(user.id, {
        log_date: dateKey,
        logged_at: `${dateKey}T15:00:00.000Z`,
        mood_label: goodNight ? "calm" : "tired",
        intensity: goodNight ? 8 : 5,
        is_demo: true,
      });

      await createEnergyLog(user.id, {
        log_date: dateKey,
        logged_at: `${dateKey}T11:00:00.000Z`,
        level: goodNight ? 8 : 4,
        is_demo: true,
      });

      await createStressLog(user.id, {
        log_date: dateKey,
        logged_at: `${dateKey}T16:00:00.000Z`,
        level: goodNight ? 3 : 7,
        explanation: goodNight ? "Steady schedule" : "Back-to-back deadlines",
        is_demo: true,
      });

      await createBodyMetric(user.id, {
        metric_date: dateKey,
        metric_type: "weight",
        value: Number((74.6 - (9 - offset) * 0.05).toFixed(1)),
        unit: "kg",
        is_demo: true,
      });

      await createRecoveryLog(user.id, {
        log_date: dateKey,
        perceived_recovery: goodNight ? 8 : 5,
        muscle_soreness: offset % 2 === 0 ? 5 : 3,
        fatigue: goodNight ? 3 : 7,
        readiness: goodNight ? 8 : 5,
        is_demo: true,
      });

      if (goodNight) {
        await toggleHabitCompletion(user.id, {
          habit_id: habitA.id,
          completed_date: dateKey,
          status: "completed",
          is_demo: true,
        });
      }
      if (offset % 2 === 0) {
        await toggleHabitCompletion(user.id, {
          habit_id: habitB.id,
          completed_date: dateKey,
          status: "completed",
          is_demo: true,
        });
      }
    }

    await createJournalEntry(user.id, {
      entry_date: todayKey,
      title: "Baseline reflection (demo)",
      content:
        "Noticed steadier focus on mornings following 7.5+ hours of sleep and lower afternoon caffeine.",
      mood_label: "calm",
      tags: ["sleep", "focus"],
      is_demo: true,
    });

    return jsonOk({ seeded: true, days: 10 });
  });
}

export async function DELETE() {
  return withAuth(async (user) => {
    const deleted = await clearDemoDataForUser(user.id);
    return jsonOk({ cleared: true, deleted });
  });
}
