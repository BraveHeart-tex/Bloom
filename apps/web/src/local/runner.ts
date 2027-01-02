import { holdUpdate } from "../pwa/update-hold.ts";
import { accountTables, readAccountMeta } from "./databases";
import type { AccountDatabase, AccountMeta } from "./databases";
import { storageFailed } from "./results";
import type { CommandResult, Refusal } from "./results";

export interface CommandProbes {
  readonly afterValidation?: () => void | Promise<void>;
  readonly beforeCommit?: () => void;
  readonly beforePublish?: () => void | Promise<void>;
  readonly afterPublishWrites?: () => void;
  readonly betweenAccessSteps?: () => void | Promise<void>;
}

export interface CommandContext {
  readonly accountId: string;
  readonly accessVersion: number;
  readonly db: AccountDatabase;
  readonly isActive: () => boolean;
  readonly probes: CommandProbes;
}

export function isOpenFor(
  meta: AccountMeta | undefined,
  {
    accountId,
    accessVersion,
  }: Pick<CommandContext, "accountId" | "accessVersion">,
): meta is AccountMeta {
  return (
    meta !== undefined &&
    !meta.signedOut &&
    meta.owner === accountId &&
    meta.accessVersion === accessVersion
  );
}

export type Outcome<T> =
  { readonly kind: "write"; readonly value: T } | Refusal;

interface SameRevision<T> {
  readonly kind: "same-revision";
  readonly value: T;
}

class Refused extends Error {
  readonly result: Refusal;

  constructor(result: Refusal) {
    super(result.kind);
    this.result = result;
  }
}

export async function markRemindersPending(
  db: AccountDatabase,
  dataRevision: number,
): Promise<void> {
  await db.reminderIntent.put({ key: "reminders", dirty: true, dataRevision });
}

export async function runCommand<T>(
  context: CommandContext,
  write: (dataRevision: number) => Promise<Outcome<T> | SameRevision<T>>,
): Promise<CommandResult<T>> {
  const { db, probes } = context;
  await probes.afterValidation?.();
  const release = holdUpdate();
  try {
    return await db.transaction("rw", accountTables(db), async () => {
      const meta = await readAccountMeta(db);
      if (!context.isActive() || !isOpenFor(meta, context)) {
        throw new Refused({ kind: "fenced" });
      }
      const nextRevision = meta.dataRevision + 1;
      const outcome = await write(nextRevision);
      if (outcome.kind !== "write" && outcome.kind !== "same-revision") {
        throw new Refused(outcome);
      }
      if (outcome.kind === "write") {
        await db.meta.put({ ...meta, dataRevision: nextRevision });
        await markRemindersPending(db, nextRevision);
      }
      if (!context.isActive()) {
        throw new Refused({ kind: "fenced" });
      }
      probes.beforeCommit?.();
      return {
        kind: "committed" as const,
        dataRevision:
          outcome.kind === "write" ? nextRevision : meta.dataRevision,
        value: outcome.value,
      };
    });
  } catch (error) {
    return error instanceof Refused ? error.result : storageFailed(error);
  } finally {
    release();
  }
}
