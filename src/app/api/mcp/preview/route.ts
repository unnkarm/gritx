import { NextRequest } from "next/server";
import { withAuth, jsonError, jsonOk } from "@/lib/utils/api";
import { executeMcpToolCall } from "@/lib/services/mcp";

/**
 * Authenticated in-app MCP Inspector endpoint so users/judges can test any
 * read-only MCP tool live inside GRIT without needing an external client.
 */
export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      arguments?: Record<string, unknown>;
      allowJournal?: boolean;
      allowBodyMetrics?: boolean;
    };

    const name = body.name?.trim();
    if (!name) return jsonError("Tool name is required.", 400);

    const result = await executeMcpToolCall(
      {
        userId: user.id,
        tokenId: null,
        scopes: ["ledger:read", "trials:read", "summary:read", "brief:read"],
        allowJournal: Boolean(body.allowJournal ?? false),
        allowBodyMetrics: Boolean(body.allowBodyMetrics ?? false),
      },
      name,
      body.arguments ?? {}
    );

    return jsonOk({ tool: name, result });
  });
}
