import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { trialCreateSchema } from "@/lib/validation/schemas";
import { createTrial, listTrialsWithStats } from "@/lib/services/trials";
import { TRIAL_PROTOCOL_LIBRARY } from "@/lib/analytics/bayesian-trials";

export async function GET() {
  return withAuth(async (user) => {
    const trials = await listTrialsWithStats(user.id);
    return jsonOk({ trials, protocols: TRIAL_PROTOCOL_LIBRARY });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = trialCreateSchema.parse(body);
    const trial = await createTrial(user.id, parsed);
    return jsonOk({ trial }, 201);
  });
}
