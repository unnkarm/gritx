import { NextRequest, NextResponse } from "next/server";
import {
  executeMcpToolCall,
  MCP_PROTOCOL_VERSION,
  MCP_TOOLS,
  resolveMcpBearerToken,
} from "@/lib/services/mcp";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function rpcOk(id: string | number | null, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result });
}

function rpcErr(id: string | number | null, code: number, message: string, status = 200) {
  return NextResponse.json(
    { jsonrpc: "2.0", id, error: { code, message } },
    { status }
  );
}

/**
 * Discovery metadata for GRIT's read-only scoped MCP server.
 */
export async function GET() {
  return NextResponse.json({
    name: "grit-personal-biology-mcp",
    version: "1.0.0",
    protocolVersion: MCP_PROTOCOL_VERSION,
    readOnly: true,
    auth: "Authorization: Bearer grit_mcp_<token>",
    privacy: "Private journal entries and body metrics are excluded unless both user settings and token scopes opt in.",
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
  });
}

/**
 * Read-only JSON-RPC 2.0 MCP Server endpoint.
 * Methods: initialize, ping, tools/list, tools/call
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const rawToken = match?.[1]?.trim();

  if (!rawToken) {
    return rpcErr(null, -32001, "Missing Bearer MCP token. Create one in GRIT → Biology → MCP Server.", 401);
  }

  const auth = await resolveMcpBearerToken(rawToken);
  if (!auth) {
    return rpcErr(null, -32001, "Invalid or revoked MCP token.", 401);
  }

  let body: JsonRpcRequest;
  try {
    body = (await req.json()) as JsonRpcRequest;
  } catch {
    return rpcErr(null, -32700, "Parse error: invalid JSON body.", 400);
  }

  const id = body.id ?? null;
  const method = body.method ?? "";

  if (method === "initialize") {
    return rpcOk(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: {
        name: "grit-personal-biology-mcp",
        version: "1.0.0",
      },
    });
  }

  if (method === "ping") {
    return rpcOk(id, {});
  }

  if (method === "tools/list") {
    return rpcOk(id, { tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const params = body.params ?? {};
    const toolName = typeof params.name === "string" ? params.name : "";
    const toolArgs =
      params.arguments && typeof params.arguments === "object"
        ? (params.arguments as Record<string, unknown>)
        : {};

    try {
      const result = await executeMcpToolCall(auth, toolName, toolArgs);
      return rpcOk(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
        structuredContent: result,
        isError: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Tool execution failed.";
      const code = message.startsWith("UNKNOWN_TOOL")
        ? -32601
        : message.startsWith("FORBIDDEN_SCOPE")
          ? -32003
          : -32000;
      return rpcErr(id, code, message);
    }
  }

  return rpcErr(id, -32601, `Method not found: ${method}`);
}
