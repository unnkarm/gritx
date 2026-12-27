import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { mcpTokenCreateSchema } from "@/lib/validation/schemas";
import {
  createMcpToken,
  deleteMcpToken,
  listMcpTokens,
  revokeMcpToken,
} from "@/lib/services/mcp";

export async function GET() {
  return withAuth(async (user) => {
    const tokens = await listMcpTokens(user.id);
    return jsonOk({ tokens });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = mcpTokenCreateSchema.parse(body);
    const created = await createMcpToken(user.id, parsed);
    return jsonOk(created, 201);
  });
}

export async function DELETE(req: NextRequest) {
  return withAuth(async (user) => {
    const id = req.nextUrl.searchParams.get("id")?.trim();
    const hard = req.nextUrl.searchParams.get("hard") === "true";
    if (!id) return jsonError("Token id is required.", 400);

    const ok = hard ? await deleteMcpToken(user.id, id) : await revokeMcpToken(user.id, id);
    if (!ok) return jsonError("Token not found.", 404);
    return jsonOk({ ok: true });
  });
}
