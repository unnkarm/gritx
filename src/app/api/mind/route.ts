import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import {
  createEnergyLog,
  createJournalEntry,
  createMoodLog,
  createStressLog,
  listMindData,
} from "@/lib/services/mind";
import {
  energyCreateSchema,
  journalCreateSchema,
  moodCreateSchema,
  stressCreateSchema,
} from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const startDate = req.nextUrl.searchParams.get("startDate") ?? undefined;
    const endDate = req.nextUrl.searchParams.get("endDate") ?? undefined;
    const search = req.nextUrl.searchParams.get("search") ?? undefined;
    const data = await listMindData(user.id, { startDate, endDate, search });
    return jsonOk(data);
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = (await req.json()) as { kind?: string; data?: unknown };
    switch (body.kind) {
      case "mood": {
        const parsed = moodCreateSchema.parse(body.data);
        const record = await createMoodLog(user.id, parsed);
        return jsonOk({ record }, 201);
      }
      case "energy": {
        const parsed = energyCreateSchema.parse(body.data);
        const record = await createEnergyLog(user.id, parsed);
        return jsonOk({ record }, 201);
      }
      case "stress": {
        const parsed = stressCreateSchema.parse(body.data);
        const record = await createStressLog(user.id, parsed);
        return jsonOk({ record }, 201);
      }
      case "journal": {
        const parsed = journalCreateSchema.parse(body.data);
        const record = await createJournalEntry(user.id, parsed);
        return jsonOk({ record }, 201);
      }
      default:
        return jsonError("Invalid mind entry kind.", 400);
    }
  });
}
