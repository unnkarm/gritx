import { NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/db/config";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getPgExecutor } from "@/lib/db/pg-client";
import {
  ensureUserInitialized,
  setLocalSessionCookie,
  verifyPassword,
} from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/utils/api";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid credentials format.", 400, parsed.error.flatten());
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return jsonError(error?.message || "Invalid email or password.", 401);
      }
      await ensureUserInitialized(data.user.id, data.user.email ?? email);
      return jsonOk({ user: { id: data.user.id, email: data.user.email } });
    }

    const exec = await getPgExecutor();
    const { rows } = await exec.query<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM local_accounts WHERE email = $1",
      [email]
    );
    const account = rows[0];
    if (!account || !verifyPassword(password, account.password_hash)) {
      return jsonError("Invalid email or password.", 401);
    }

    await setLocalSessionCookie({ id: account.id, email: account.email });
    await ensureUserInitialized(account.id, account.email);
    return jsonOk({ user: { id: account.id, email: account.email } });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Login failed.", 500);
  }
}
