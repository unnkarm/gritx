import { isSupabaseConfigured } from "@/lib/db/config";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { clearLocalSessionCookie } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/utils/api";

export async function POST() {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } else {
      await clearLocalSessionCookie();
    }
    return jsonOk({ ok: true });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Logout failed.", 500);
  }
}
