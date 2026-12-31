import type {
  AccountAccess,
  AccountDatabase,
  AccountMeta,
  ControlDatabase,
} from "./databases";
import { readAccountMeta } from "./databases";
import type { ReloadRequired, StorageFailed } from "./results";

export type AccessFailure = ReloadRequired | StorageFailed;

type Failure = AccessFailure;

type StartSignInResult =
  { readonly kind: "started"; readonly attemptId: string } | Failure;

export type EndAccessResult = { readonly kind: "ended" } | Failure;

interface PendingAccess {
  readonly kind: "pending-access";
  readonly attemptId: string | undefined;
  readonly signOuts: readonly string[];
}

interface AttemptNotCurrent {
  readonly kind: "attempt-not-current";
}

export interface AccessCommands<Opened> {
  readonly startSignIn: () => Promise<StartSignInResult>;
  readonly completeSignIn: (
    attemptId: string,
    accountId: string,
  ) => Promise<Opened | AttemptNotCurrent | Failure>;
  readonly signOut: (accountId: string) => Promise<EndAccessResult>;
  readonly revoke: (accountId: string) => Promise<EndAccessResult>;
  readonly readPendingAccess: () => Promise<PendingAccess | Failure>;
  readonly acknowledgeSignOuts: (
    accountIds: readonly string[],
  ) => Promise<{ readonly kind: "acknowledged" } | Failure>;
}

interface AccessContext<Opened> {
  readonly control: ControlDatabase;
  readonly withAccount: <T>(
    accountId: string,
    use: (db: AccountDatabase) => Promise<T>,
  ) => Promise<T>;
  readonly openAccount: (accountId: string) => Promise<Opened>;
  readonly endSession: (accountId: string) => void;
  readonly failed: (error: unknown) => Failure;
  readonly newId: () => string;
  readonly betweenSteps: () => Promise<void>;
}

export async function syncAccountAccess(
  db: AccountDatabase,
  accountId: string,
  access: AccountAccess | undefined,
): Promise<AccountMeta> {
  return db.transaction("rw", db.meta, async () => {
    const existing = await readAccountMeta(db);
    const meta: AccountMeta = existing ?? {
      key: "account",
      owner: accountId,
      dataRevision: 0,
      datasetGeneration: 0,
      signedOut: false,
      accessVersion: 0,
    };
    const synced =
      access !== undefined && access.version > meta.accessVersion
        ? {
            ...meta,
            signedOut: access.state !== "granted",
            accessVersion: access.version,
          }
        : meta;
    if (synced !== existing) {
      await db.meta.put(synced);
    }
    return synced;
  });
}

function nextVersion(rows: readonly AccountAccess[], atLeast = 0): number {
  return Math.max(atLeast, ...rows.map(({ version }) => version)) + 1;
}

export function accessCommands<Opened>({
  control,
  withAccount,
  openAccount,
  endSession,
  failed,
  newId,
  betweenSteps,
}: AccessContext<Opened>) {
  async function copyFence({
    accountId,
    version,
  }: AccountAccess): Promise<EndAccessResult> {
    try {
      await withAccount(accountId, async (db) =>
        syncAccountAccess(db, accountId, await control.access.get(accountId)),
      );
      await betweenSteps();
      await control.access
        .where({ accountId })
        .and((row) => row.version === version)
        .modify({ fenceCopyPending: false });
      return { kind: "ended" };
    } catch (error) {
      return failed(error);
    }
  }

  async function finishFences(rows: readonly AccountAccess[]): Promise<void> {
    for (const row of rows.filter((access) => access.fenceCopyPending)) {
      await copyFence(row);
    }
  }

  async function endAccess(
    accountId: string,
    ended: "signed-out" | "revoked",
  ): Promise<EndAccessResult> {
    try {
      const fenced = await control.transaction(
        "rw",
        control.tables,
        async () => {
          const rows = await control.access.toArray();
          const current = rows.find((row) => row.accountId === accountId);
          const row: AccountAccess = {
            accountId,
            state: current?.state === "revoked" ? "revoked" : ended,
            version: nextVersion(rows),
            fenceCopyPending: true,
          };
          await control.access.put(row);
          if (ended === "signed-out") {
            await control.signInAttempt.clear();
            await control.pendingSignOut.put({ accountId });
          }
          return row;
        },
      );
      endSession(accountId);
      await betweenSteps();
      return await copyFence(fenced);
    } catch (error) {
      return failed(error);
    }
  }

  async function isCurrent(attemptId: string): Promise<boolean> {
    return (await control.signInAttempt.get("attempt"))?.id === attemptId;
  }

  async function copiedVersion(accountId: string): Promise<number> {
    if ((await control.access.get(accountId)) !== undefined) {
      return 0;
    }
    return withAccount(
      accountId,
      async (db) => (await readAccountMeta(db))?.accessVersion ?? 0,
    );
  }

  function grant(attemptId: string, accountId: string, atLeast: number) {
    return control.transaction("rw", control.tables, async () => {
      if (!(await isCurrent(attemptId))) {
        return undefined;
      }
      await control.signInAttempt.clear();
      const rows = await control.access.toArray();
      const version = nextVersion(rows, atLeast);
      const granted = rows.filter(({ state }) => state === "granted");
      const switched = granted
        .filter((row) => row.accountId !== accountId)
        .map((row): AccountAccess => ({
          ...row,
          state: "signed-out",
          version,
          fenceCopyPending: true,
        }));
      await control.access.bulkPut(switched);
      if (!granted.some((row) => row.accountId === accountId)) {
        await control.access.put({
          accountId,
          state: "granted",
          version,
          fenceCopyPending: false,
        });
      }
      return switched;
    });
  }

  const commands: AccessCommands<Opened> = {
    async startSignIn() {
      try {
        const id = newId();
        await control.signInAttempt.put({ key: "attempt", id });
        return { kind: "started", attemptId: id };
      } catch (error) {
        return failed(error);
      }
    },
    async completeSignIn(attemptId, accountId) {
      try {
        if (!(await isCurrent(attemptId))) {
          return { kind: "attempt-not-current" };
        }
        const atLeast = await copiedVersion(accountId);
        await betweenSteps();
        const switched = await grant(attemptId, accountId, atLeast);
        if (switched === undefined) {
          return { kind: "attempt-not-current" };
        }
        for (const row of switched) {
          endSession(row.accountId);
          await betweenSteps();
          const copied = await copyFence(row);
          if (copied.kind !== "ended") {
            return copied;
          }
        }
        await betweenSteps();
      } catch (error) {
        return failed(error);
      }
      return openAccount(accountId);
    },
    signOut: (accountId) => endAccess(accountId, "signed-out"),
    revoke: (accountId) => endAccess(accountId, "revoked"),
    async readPendingAccess() {
      try {
        return await control.transaction("r", control.tables, async () => ({
          kind: "pending-access" as const,
          attemptId: (await control.signInAttempt.get("attempt"))?.id,
          signOuts: await control.pendingSignOut.toCollection().primaryKeys(),
        }));
      } catch (error) {
        return failed(error);
      }
    },
    async acknowledgeSignOuts(accountIds) {
      try {
        await control.pendingSignOut.bulkDelete([...accountIds]);
        return { kind: "acknowledged" };
      } catch (error) {
        return failed(error);
      }
    },
  };

  return { commands, finishFences };
}
