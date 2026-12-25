import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import {
  createBodyMetric,
  createRecoveryLog,
  listRecoveryData,
} from "@/lib/services/recovery";
import { bodyMetricCreateSchema, recoveryCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const data = await listRecoveryData(user.id, { startDate, endDate });
    return jsonOk(data);
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = (await req.json()) as { kind?: string; data?: unknown };
    if (body.kind === "metric") {
      const parsed = bodyMetricCreateSchema.parse(body.data);
      const record = await createBodyMetric(user.id, parsed);
      return jsonOk({ record }, 201);
    }
    if (body.kind === "recovery") {
      const parsed = recoveryCreateSchema.parse(body.data);
      const record = await createRecoveryLog(user.id, parsed);
      return jsonOk({ record }, 201);
    }
    return jsonError("Invalid recovery entry kind.", 400);
  });
}
