import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

describe("personalization preference migration", () => {
  let db: PGlite | null = null;

  afterEach(async () => {
    await db?.close();
    db = null;
  });

  it(
    "upgrades existing rows safely and leaves setup incomplete for new users",
    async () => {
      db = new PGlite();
      await db.exec("CREATE TABLE user_preferences (user_id TEXT PRIMARY KEY)");
      await db.exec("INSERT INTO user_preferences (user_id) VALUES ('existing-user')");

      const migration = readFileSync(
        path.join(
          process.cwd(),
          "supabase",
          "migrations",
          "0005_personalization_preferences.sql"
        ),
        "utf8"
      );
      await db.exec(migration);
      await db.exec(migration);

      const existing = await db.query<{
        onboarding_completed: boolean;
        assistant_language: string;
        primary_focus: string;
      }>(
        "SELECT onboarding_completed, assistant_language, primary_focus FROM user_preferences WHERE user_id = 'existing-user'"
      );
      expect(existing.rows[0]).toEqual({
        onboarding_completed: true,
        assistant_language: "en-IN",
        primary_focus: "consistency",
      });

      await db.exec("INSERT INTO user_preferences (user_id) VALUES ('new-user')");
      const created = await db.query<{ onboarding_completed: boolean }>(
        "SELECT onboarding_completed FROM user_preferences WHERE user_id = 'new-user'"
      );
      expect(created.rows[0]?.onboarding_completed).toBe(false);
    },
    15000
  );
});
