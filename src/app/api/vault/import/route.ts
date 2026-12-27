import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { vaultImportSchema } from "@/lib/validation/schemas";
import { importVaultPayload } from "@/lib/services/vault";

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = vaultImportSchema.parse(body);
    const result = await importVaultPayload(user.id, parsed);
    return jsonOk(result, 201);
  });
}
