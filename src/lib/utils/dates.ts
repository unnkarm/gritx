/**
 * Timezone-safe date formatting and range calculation helpers.
 * All daily buckets in GRIT are computed in the user's selected IANA timezone.
 */

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidLocale(locale: string): boolean {
  try {
    return (
      Intl.DateTimeFormat.supportedLocalesOf([locale]).length === 1 &&
      Intl.NumberFormat.supportedLocalesOf([locale]).length === 1
    );
  } catch {
    return false;
  }
}

export function getDateKeyInTimezone(date: Date | string, timeZone = "UTC"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const tz = isValidTimezone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getTimeInTimezone(
  date: Date | string,
  timeZone = "UTC",
  locale = "en-GB"
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const tz = isValidTimezone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function getHourInTimezone(date: Date | string, timeZone = "UTC"): number {
  const d = typeof date === "string" ? new Date(date) : date;
  const tz = isValidTimezone(timeZone) ? timeZone : "UTC";
  const str = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "numeric",
    hour12: false,
  }).format(d);
  return Number.parseInt(str, 10) || 0;
}

export function getTimeBasedGreeting(date: Date | string, timeZone = "UTC"): string {
  const hour = getHourInTimezone(date, timeZone);
  if (hour >= 5 && hour < 12) return "Good morning.";
  if (hour >= 12 && hour < 17) return "Good afternoon.";
  if (hour >= 17 && hour < 22) return "Good evening.";
  return "Good night.";
}

export function formatEditorialDate(
  dateKey: string,
  timeZone = "UTC",
  locale = "en-GB"
): string {
  return formatLocalizedDate(dateKey, timeZone, locale);
}

export function formatLocalizedDate(
  dateKey: string,
  _timeZone = "UTC",
  locale = "en-GB"
): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(utcMidday);
}

export function getWeekStartDateKey(dateKey: string, weekStart: "sunday" | "monday"): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const firstDay = weekStart === "sunday" ? 0 : 1;
  const offset = (date.getUTCDay() - firstDay + 7) % 7;
  return addDaysToDateKey(dateKey, -offset);
}

export function formatNumber(value: number, locale = "en-GB"): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function enumerateDateKeys(startDateKey: string, endDateKey: string): string[] {
  const keys: string[] = [];
  let cursor = startDateKey;
  let guard = 0;
  while (cursor <= endDateKey && guard < 400) {
    keys.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return keys;
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "—";
  const rounded = Math.max(0, Math.round(minutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function calculateSleepDurationMinutes(bedtimeIso: string, wakeTimeIso: string): number {
  const start = new Date(bedtimeIso).getTime();
  const end = new Date(wakeTimeIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 60000);
}

/** Format an ISO timestamp for <input type="datetime-local"> using the browser's local timezone. */
export function toDateTimeLocalValue(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
