import { withAuth, jsonOk } from "@/lib/utils/api";
import { deleteAllUserAccountData } from "@/lib/services/data-management";
import { clearLocalSessionCookie } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/db/config";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

export async function DELETE() {
  return withAuth(async (user) => {
    await deleteAllUserAccountData(user.id);
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } else {
      await clearLocalSessionCookie();
    }
    return jsonOk({ deleted: true });
  });
}
