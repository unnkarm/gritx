import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { trialCheckinSchema } from "@/lib/validation/schemas";
import { upsertTrialCheckin } from "@/lib/services/trials";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withAuth(async (user) => {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = trialCheckinSchema.parse(body);
    const checkin = await upsertTrialCheckin(user.id, id, parsed);
    if (!checkin) return jsonError("Trial not found.", 404);
    return jsonOk({ checkin }, 201);
  });
}
