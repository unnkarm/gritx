import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { createSleepRecord, listSleepRecords } from "@/lib/services/sleep";
import { sleepCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const records = await listSleepRecords(user.id, { startDate, endDate });
    return jsonOk({ records });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = sleepCreateSchema.parse(body);
    const record = await createSleepRecord(user.id, parsed);
    return jsonOk({ record }, 201);
  });
}
