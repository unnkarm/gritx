import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireUser, type AuthUser } from "@/lib/auth/session";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

export async function withAuth(
  handler: (user: AuthUser) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const user = await requireUser();
    return await handler(user);
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return jsonError("Authentication required.", 401);
    }
    if (err instanceof ZodError) {
      return jsonError("Validation failed.", 400, err.flatten());
    }
    if (err instanceof SyntaxError) {
      return jsonError("Invalid JSON request body.", 400);
    }
    const pgCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : undefined;
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    if (pgCode === "22P02" || message.includes("invalid input syntax for type uuid")) {
      return jsonError("Invalid record identifier.", 400);
    }
    return jsonError(message, 500);
  }
}
