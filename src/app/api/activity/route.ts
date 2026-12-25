import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { createActivity, listActivities } from "@/lib/services/activity";
import { activityCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const records = await listActivities(user.id, { startDate, endDate });
    return jsonOk({ records });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = activityCreateSchema.parse(body);
    const record = await createActivity(user.id, parsed);
    return jsonOk({ record }, 201);
  });
}
