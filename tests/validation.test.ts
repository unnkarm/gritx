import { describe, expect, it } from "vitest";
import {
  activityCreateSchema,
  mealCreateSchema,
  settingsUpdateSchema,
  sleepCreateSchema,
  waterCreateSchema,
} from "../src/lib/validation/schemas";

describe("API request validation schemas", () => {
  it("validates sleep creation payloads", () => {
    const ok = sleepCreateSchema.safeParse({
      record_date: "2026-12-16",
      bedtime: "2026-12-15T23:30:00.000Z",
      wake_time: "2026-12-16T07:00:00.000Z",
      sleep_quality: 8,
    });
    expect(ok.success).toBe(true);

    const bad = sleepCreateSchema.safeParse({
      record_date: "16-12-2026",
      bedtime: "2026-12-15T23:30:00.000Z",
      wake_time: "2026-12-16T07:00:00.000Z",
      sleep_quality: 15,
    });
    expect(bad.success).toBe(false);
  });

  it("requires at least one food item per meal", () => {
    const emptyMeal = mealCreateSchema.safeParse({
      meal_date: "2026-12-16",
      category: "breakfast",
      items: [],
    });
    expect(emptyMeal.success).toBe(false);
  });

  it("rejects negative or excessive water amounts", () => {
    expect(
      waterCreateSchema.safeParse({ log_date: "2026-12-16", amount_ml: -50 }).success
    ).toBe(false);
    expect(
      waterCreateSchema.safeParse({ log_date: "2026-12-16", amount_ml: 500 }).success
    ).toBe(true);
  });

  it("validates activity categories and duration", () => {
    expect(
      activityCreateSchema.safeParse({
        activity_date: "2026-12-16",
        activity_type: "strength_training",
        duration_minutes: 45,
      }).success
    ).toBe(true);
  });

  it("validates regional display and agent preferences", () => {
    expect(
      settingsUpdateSchema.safeParse({
        preferences: {
          regional_format: "de-DE",
          timezone: "Europe/Paris",
          assistant_language: "hi-IN",
          primary_focus: "sleep",
          coaching_style: "data_led",
        },
      }).success
    ).toBe(true);

    expect(
      settingsUpdateSchema.safeParse({
        preferences: {
          regional_format: "not_a_locale",
          timezone: "Not/A_Timezone",
        },
      }).success
    ).toBe(false);
  });
});
