import crypto from "node:crypto";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/db/config";
import { getPgExecutor } from "@/lib/db/pg-client";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/db/supabase-server";
import { findOne, insertOne } from "@/lib/db/repo";

export interface AuthUser {
  id: string;
  email: string;
}

const LOCAL_SESSION_COOKIE = "grit_session";

function getSessionSecret(): string {
  const configured = process.env.GRIT_SESSION_SECRET?.trim();
  if (configured && configured !== "change-me-to-a-long-random-string") {
    return configured;
  }
  if (process.env.VERCEL) {
    throw new Error(
      "GRIT_SESSION_SECRET is required in production when using direct PostgreSQL authentication."
    );
  }
  return "grit-local-dev-secret-change-in-production";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signSessionToken(payload: { userId: string; email: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { userId: string; email: string } | null {
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      userId: string;
      email: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return { userId: parsed.userId, email: parsed.email };
  } catch {
    return null;
  }
}

export async function setLocalSessionCookie(user: AuthUser): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  });
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production" && process.env.VERCEL === "1",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearLocalSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}

export async function ensureUserInitialized(userId: string, email: string | null): Promise<void> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("profiles")
        .upsert(
          { user_id: userId, display_name: email ? email.split("@")[0] : "GRIT User", email },
          { onConflict: "user_id", ignoreDuplicates: true }
        );
      await admin
        .from("user_preferences")
        .upsert(
          {
            user_id: userId,
            unit_system: "metric",
            timezone: "UTC",
            regional_format: "en-GB",
            week_start: "monday",
            assistant_language: "en-IN",
            primary_focus: "consistency",
            coaching_style: "supportive",
            onboarding_completed: false,
            theme: "dark",
            ai_enabled: true,
            ai_share_journal: false,
            ai_share_body_metrics: true,
            habit_reminders_enabled: true,
            default_reminder_time: "20:00",
          },
          { onConflict: "user_id", ignoreDuplicates: true }
        );
      await admin
        .from("daily_goals")
        .upsert(
          {
            user_id: userId,
            calories_target: null,
            protein_g_target: null,
            carbs_g_target: null,
            fat_g_target: null,
            fibre_g_target: null,
            water_ml_target: null,
            sleep_minutes_target: null,
            steps_target: null,
            exercise_minutes_target: null,
          },
          { onConflict: "user_id", ignoreDuplicates: true }
        );
      return;
    }
  }

  const existingProfile = await findOne("profiles", userId);
  if (!existingProfile) {
    await insertOne("profiles", userId, {
      display_name: email ? email.split("@")[0] : "GRIT User",
      email,
    });
  }

  const existingPrefs = await findOne("user_preferences", userId);
  if (!existingPrefs) {
    await insertOne("user_preferences", userId, {
      unit_system: "metric",
      timezone: "UTC",
      regional_format: "en-GB",
      week_start: "monday",
      assistant_language: "en-IN",
      primary_focus: "consistency",
      coaching_style: "supportive",
      onboarding_completed: false,
      theme: "dark",
      ai_enabled: true,
      ai_share_journal: false,
      ai_share_body_metrics: true,
      habit_reminders_enabled: true,
      default_reminder_time: "20:00",
    });
  }

  const existingGoals = await findOne("daily_goals", userId);
  if (!existingGoals) {
    // Goals intentionally start unset so GRIT never prescribes an arbitrary calorie or weight target.
    await insertOne("daily_goals", userId, {
      calories_target: null,
      protein_g_target: null,
      carbs_g_target: null,
      fat_g_target: null,
      fibre_g_target: null,
      water_ml_target: null,
      sleep_minutes_target: null,
      steps_target: null,
      exercise_minutes_target: null,
    });
  }
}

export async function getAuthenticatedUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    return { id: user.id, email: user.email ?? "" };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = verifySessionToken(token);
  if (!session) return null;

  // Verify account still exists in local_accounts
  const exec = await getPgExecutor();
  const { rows } = await exec.query<{ id: string; email: string }>(
    "SELECT id, email FROM local_accounts WHERE id = $1",
    [session.userId]
  );
  if (rows.length === 0) return null;
  return { id: rows[0].id, email: rows[0].email };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  await ensureUserInitialized(user.id, user.email);
  return user;
}
