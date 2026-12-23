import { openAccountDatabase } from "../databases";
import type { IndexedDbAccess } from "../databases";
import type { Migration } from "../migrations";

export const testAccountId = "account-test-1";

export type StoreDump = Readonly<Record<string, readonly unknown[]>>;

export async function dumpAccountStores(
  storage: IndexedDbAccess,
  accountId: string,
  migrations?: readonly Migration[],
): Promise<StoreDump> {
  const db = openAccountDatabase(storage, accountId, { migrations });
  await db.open();
  try {
    const entries = await Promise.all(
      db.tables.map(
        async (table) => [table.name, await table.toArray()] as const,
      ),
    );
    return Object.fromEntries(entries);
  } finally {
    db.close();
  }
}

export function quotaExceeded(): never {
  throw new DOMException("injected quota failure", "QuotaExceededError");
}
