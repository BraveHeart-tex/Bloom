import type { SessionStatus } from "@bloom/contracts";

interface SessionRow {
  accountId: string;
  email: string;
  enabled: 0 | 1;
}

export function identityStore({ DB: db }: Pick<Cloudflare.Env, "DB">) {
  return {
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
