import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import {
  deleteEnergyLog,
  deleteJournalEntry,
  deleteMoodLog,
  deleteStressLog,
  updateJournalEntry,
} from "@/lib/services/mind";
import { journalUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  return withAuth(async (user) => {
    const { kind, id } = await context.params;
    if (kind !== "journal") return jsonError("Only journal entries support PATCH.", 400);
    const body = await req.json();
    const parsed = journalUpdateSchema.parse(body);
    const updated = await updateJournalEntry(user.id, id, parsed);
    if (!updated) return jsonError("Journal entry not found.", 404);
    return jsonOk({ record: updated });
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  return withAuth(async (user) => {
    const { kind, id } = await context.params;
    let ok = false;
    if (kind === "mood") ok = await deleteMoodLog(user.id, id);
    else if (kind === "energy") ok = await deleteEnergyLog(user.id, id);
    else if (kind === "stress") ok = await deleteStressLog(user.id, id);
    else if (kind === "journal") ok = await deleteJournalEntry(user.id, id);
    else return jsonError("Invalid mind entry kind.", 400);

    if (!ok) return jsonError("Record not found.", 404);
    return jsonOk({ deleted: true });
  });
}
