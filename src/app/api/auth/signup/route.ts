import { NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/db/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getPgExecutor } from "@/lib/db/pg-client";
import {
  ensureUserInitialized,
  hashPassword,
  setLocalSessionCookie,
} from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/utils/api";

const signupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().trim().min(1).max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid sign-up details.", 400, parsed.error.flatten());
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${req.nextUrl.origin}/auth/callback`,
        },
      });
      if (error) {
        return jsonError(error.message, 400);
      }
      if (data.user) {
        const admin = createSupabaseAdminClient();
        // When email confirmation is required and no service-role key is set,
        // RLS blocks inserts without an active session; initialization runs on first sign-in instead.
        if (admin || data.session) {
          await ensureUserInitialized(data.user.id, data.user.email ?? email);
          if (parsed.data.displayName) {
            if (admin) {
              await admin
                .from("profiles")
                .update({ display_name: parsed.data.displayName })
                .eq("user_id", data.user.id);
            } else {
              await supabase
                .from("profiles")
                .update({ display_name: parsed.data.displayName })
                .eq("user_id", data.user.id);
            }
          }
        }
      }
      return jsonOk(
        {
          user: data.user ? { id: data.user.id, email: data.user.email } : null,
          requiresEmailConfirmation: !data.session,
        },
        201
      );
    }

    const exec = await getPgExecutor();
    const existing = await exec.query<{ id: string }>(
      "SELECT id FROM local_accounts WHERE email = $1",
      [email]
    );
    if (existing.rows.length > 0) {
      return jsonError("An account with this email already exists.", 409);
    }

    const passwordHash = hashPassword(password);
    const { rows } = await exec.query<{ id: string; email: string }>(
      "INSERT INTO local_accounts (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [email, passwordHash]
    );
    const account = rows[0];

    await setLocalSessionCookie({ id: account.id, email: account.email });
    await ensureUserInitialized(account.id, account.email);
    if (parsed.data.displayName) {
      await exec.query("UPDATE profiles SET display_name = $1 WHERE user_id = $2", [
        parsed.data.displayName,
        account.id,
      ]);
    }
    return jsonOk({ user: { id: account.id, email: account.email }, requiresEmailConfirmation: false }, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Sign-up failed.", 500);
  }
}
