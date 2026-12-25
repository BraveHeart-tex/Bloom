import { applyD1Migrations, type D1Migration, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    migrations: D1Migration[];
  }
}

export async function migratedDatabase(): Promise<D1Database> {
  await reset();
  await applyD1Migrations(env.DB, inject("migrations"));
  return env.DB;
}

export async function seedAccount(account: {
  id: string;
  email: string;
  enabled?: boolean;
}) {
  await env.DB.prepare(
    "INSERT INTO account (id, email, enabled) VALUES (?1, ?2, ?3)",
  )
    .bind(account.id, account.email, account.enabled === false ? 0 : 1)
    .run();
}

export async function seedSession(session: {
  idHash: string;
  accountId: string;
  expiresAt: number;
}) {
  await env.DB.prepare(
    "INSERT INTO session (id_hash, account_id, expires_at) VALUES (?1, ?2, ?3)",
  )
    .bind(session.idHash, session.accountId, session.expiresAt)
    .run();
}

export async function disableAccount(id: string) {
  await env.DB.prepare("UPDATE account SET enabled = 0 WHERE id = ?1")
    .bind(id)
    .run();
}

export async function refuseNewSessions() {
  await env.DB.prepare(
    `CREATE TRIGGER refuse_new_sessions BEFORE INSERT ON session
     BEGIN SELECT RAISE(ABORT, 'refused by the test'); END`,
  ).run();
}

export async function sessionCount(): Promise<number> {
  return (
    (await env.DB.prepare(
      "SELECT count(*) AS total FROM session",
    ).first<number>("total")) ?? 0
  );
}
