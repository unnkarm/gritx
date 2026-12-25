import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { createWaterLog, listWaterLogs } from "@/lib/services/nutrition";
import { waterCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const logs = await listWaterLogs(user.id, { startDate, endDate });
    return jsonOk({ logs });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = waterCreateSchema.parse(body);
    const log = await createWaterLog(user.id, parsed);
    return jsonOk({ log }, 201);
  });
}
