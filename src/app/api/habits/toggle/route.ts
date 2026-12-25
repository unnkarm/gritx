import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { toggleHabitCompletion } from "@/lib/services/habits";
import { habitToggleSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = habitToggleSchema.parse(body);
    const result = await toggleHabitCompletion(user.id, parsed);
    return jsonOk(result);
  });
}
