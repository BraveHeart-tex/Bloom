import type { SessionStatus } from "@bloom/contracts";

interface SessionRow {
  accountId: string;
  email: string;
  enabled: 0 | 1;
}

export function identityStore({ DB: db }: Pick<Cloudflare.Env, "DB">) {
  return {
    async claimAccount(identity: { email: string; subject: string }) {
      const account = await db
        .prepare(
          `UPDATE account SET google_subject = ?1
           WHERE email = ?2 AND enabled = 1
             AND (google_subject IS NULL OR google_subject = ?1)
             AND NOT EXISTS (
               SELECT 1 FROM account AS other
               WHERE other.google_subject = ?1 AND other.email <> ?2
             )
           RETURNING id`,
        )
        .bind(identity.subject, identity.email)
        .first<{ id: string }>();
      return account?.id;
    },

    async createSession(session: {
      idHash: string;
      accountId: string;
      expiresAt: number;
      replacedIdHash: string | null;
    }) {
      await db.batch([
        db
          .prepare("DELETE FROM session WHERE id_hash = ?1")
          .bind(session.replacedIdHash),
        db
          .prepare(
            "INSERT INTO session (id_hash, account_id, expires_at) VALUES (?1, ?2, ?3)",
          )
          .bind(session.idHash, session.accountId, session.expiresAt),
      ]);
    },

    async sessionStatus(idHash: string, now: number): Promise<SessionStatus> {
      const row = await db
        .prepare(
          `SELECT account.id AS accountId, account.email, account.enabled
           FROM session JOIN account ON account.id = session.account_id
           WHERE session.id_hash = ?1 AND session.expires_at > ?2`,
        )
        .bind(idHash, now)
        .first<SessionRow>();
      if (row === null) return { state: "signed-out" };
      if (row.enabled === 0) return { state: "revoked" };
      return {
        state: "signed-in",
        accountId: row.accountId,
        email: row.email,
      };
    },

    async revokeSession(idHash: string) {
      await db
        .prepare("DELETE FROM session WHERE id_hash = ?1")
        .bind(idHash)
        .run();
    },

    async sweepExpiredSessions(now: number) {
      await db
        .prepare("DELETE FROM session WHERE expires_at <= ?1")
        .bind(now)
        .run();
    },
  };
}
