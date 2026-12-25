import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { createHabit, listHabitsWithStats } from "@/lib/services/habits";
import { getUserSettings } from "@/lib/services/settings";
import { getDateKeyInTimezone } from "@/lib/utils/dates";
import { habitCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const settings = await getUserSettings(user.id);
    const refDate =
      req.nextUrl.searchParams.get("date") ??
      getDateKeyInTimezone(new Date(), settings.preferences.timezone || "UTC");
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
    const data = await listHabitsWithStats(user.id, refDate, {
      startDate,
      endDate,
      includeArchived,
    });
    return jsonOk({ ...data, referenceDate: refDate });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = habitCreateSchema.parse(body);
    const habit = await createHabit(user.id, parsed);
    return jsonOk({ habit }, 201);
  });
}
