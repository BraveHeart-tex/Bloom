import { expect, test } from "vitest";
import { migratedDatabase } from "./test-support/database";

test("the migrated schema stores an account and its session", async () => {
  const db = await migratedDatabase();

  await db.batch([
    db.prepare(
      "INSERT INTO account (id, email, google_subject, enabled) VALUES ('a1', 'ada@example.com', 'g1', 1)",
    ),
    db.prepare(
      "INSERT INTO session (id_hash, account_id, expires_at) VALUES ('h1', 'a1', 1000)",
    ),
  ]);

  expect(await db.prepare("SELECT * FROM account").all()).toMatchObject({
    results: [
      {
        id: "a1",
        email: "ada@example.com",
        google_subject: "g1",
        enabled: 1,
      },
    ],
  });
  expect(await db.prepare("SELECT * FROM session").all()).toMatchObject({
    results: [{ id_hash: "h1", account_id: "a1", expires_at: 1000 }],
  });
});
