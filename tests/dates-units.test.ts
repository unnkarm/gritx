import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  calculateSleepDurationMinutes,
  formatDurationMinutes,
  formatNumber,
  formatLocalizedDate,
  isValidLocale,
  isValidTimezone,
  getWeekStartDateKey,
  getDateKeyInTimezone,
  getTimeBasedGreeting,
  toDateTimeLocalValue,
} from "../src/lib/utils/dates";
import {
  formatDistance,
  formatFluidVolume,
  formatWeight,
  toStorageDistanceKm,
  toStorageWeightKg,
} from "../src/lib/utils/units";

describe("date and timezone helpers", () => {
  it("computes sleep duration in minutes across midnight", () => {
    const mins = calculateSleepDurationMinutes(
      "2026-12-15T23:30:00.000Z",
      "2026-12-16T07:00:00.000Z"
    );
    expect(mins).toBe(450);
    expect(formatDurationMinutes(mins)).toBe("7h 30m");
  });

  it("returns 0 when wake time is before bedtime", () => {
    expect(
      calculateSleepDurationMinutes("2026-12-16T08:00:00.000Z", "2026-12-16T07:00:00.000Z")
    ).toBe(0);
  });

  it("buckets UTC timestamp into user timezone date key", () => {
    const utcLate = "2026-12-16T20:00:00.000Z";
    // +05:30 is already 2026-12-17 01:30
    expect(getDateKeyInTimezone(utcLate, "Asia/Kolkata")).toBe("2026-12-17");
    expect(getDateKeyInTimezone(utcLate, "America/New_York")).toBe("2026-12-16");
  });

  it("produces local-time greetings", () => {
    expect(getTimeBasedGreeting("2026-12-16T09:00:00.000Z", "UTC")).toBe("Good morning.");
    expect(getTimeBasedGreeting("2026-12-16T14:00:00.000Z", "UTC")).toBe("Good afternoon.");
    expect(getTimeBasedGreeting("2026-12-16T19:00:00.000Z", "UTC")).toBe("Good evening.");
  });

  it("adds days cleanly across month boundaries", () => {
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateKey("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formats display dates and numbers for a selected regional format", () => {
    expect(formatLocalizedDate("2026-12-16", "UTC", "en-US")).toMatch(
      /Wednesday, December 16/
    );
    expect(formatNumber(1234.5, "en-US")).toBe("1,234.5");
    expect(formatNumber(1234567.5, "en-IN")).toBe("12,34,567.5");
    expect(formatNumber(1234.5, "de-DE")).toBe("1.234,5");
    expect(isValidLocale("ar-SA")).toBe(true);
    expect(isValidLocale("not_a_locale")).toBe(false);
    expect(isValidTimezone("Europe/Paris")).toBe(true);
    expect(isValidTimezone("Not/A_Timezone")).toBe(false);
  });

  it("calculates week boundaries from the selected first day", () => {
    expect(getWeekStartDateKey("2026-12-27", "sunday")).toBe("2026-12-27");
    expect(getWeekStartDateKey("2026-12-27", "monday")).toBe("2026-12-21");
  });

  it("round-trips datetime-local values in local timezone without shifting", () => {
    const original = new Date(2026, 11, 24, 23, 30, 0);
    const formatted = toDateTimeLocalValue(original.toISOString());
    expect(formatted).toBe("2026-12-24T23:30");
    expect(toDateTimeLocalValue("not-a-date")).toBe("");
  });
});

describe("unit conversions", () => {
  it("converts weight accurately between kg and lb", () => {
    const kg = toStorageWeightKg(154.32, "lb");
    expect(kg).toBeCloseTo(70.0, 1);
    expect(formatWeight(70, "metric")).toBe("70.0 kg");
    expect(formatWeight(70, "imperial")).toBe("154.3 lb");
  });

  it("converts distance and fluid volume accurately", () => {
    const km = toStorageDistanceKm(6.21371, "mi");
    expect(km).toBeCloseTo(10, 2);
    expect(formatDistance(10, "metric")).toBe("10.00 km");
    expect(formatDistance(10, "imperial")).toBe("6.21 mi");
    expect(formatFluidVolume(2000, "metric")).toBe("2.00 L");
    expect(formatFluidVolume(500, "metric")).toBe("500 ml");
  });
});
