import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openHarness } from "./harness-page.ts";

function dumpStores(page: Page) {
  return page.evaluate(() => window.localHarness.dumpStores());
}

function recordPeriod(page: Page, start: string) {
  return page.evaluate(async (date) => {
    const account = await window.localHarness.openAccount();
    const result = await account.recordPeriodStart({ start: date });
    account.close();
    if (result.kind !== "committed") {
      throw new Error(`test period was not recorded: ${result.kind}`);
    }
    return result.value;
  }, start);
}

test.describe("local commands in WebKit IndexedDB (runs in a browser)", () => {
  test("a transaction that aborts after its first write leaves every store unchanged", async ({
    context,
  }) => {
    const page = await openHarness(context);
    const { id } = await recordPeriod(page, "2026-06-14");
    const before = await dumpStores(page);

    const result = await page.evaluate(async (period) => {
      const account = await window.localHarness.openAccount();
      window.localHarness.abortTransactionOnSecondWrite();
      return account.correctPeriodDates({
        id: period,
        expectedRevision: 1,
        start: "2026-06-13",
      });
    }, id);

    expect(result).toEqual({ kind: "storage-failed", code: "interrupted" });
    expect(await dumpStores(page)).toEqual(before);
  });

  test("an injected quota failure returns storage-failed and stores nothing", async ({
    context,
  }) => {
    const page = await openHarness(context);
    await recordPeriod(page, "2026-06-14");
    const before = await dumpStores(page);

    const result = await page.evaluate(async () => {
      const { openAccount, quotaExceeded } = window.localHarness;
      const account = await openAccount({
        probes: { beforeCommit: quotaExceeded },
      });
      return account.recordPeriodStart({ start: "2026-07-20" });
    });

    expect(result).toEqual({ kind: "storage-failed", code: "quota-exceeded" });
    expect(await dumpStores(page)).toEqual(before);
  });

  test("opening a newer schema version closes the connection a second page holds and signals reload there", async ({
    context,
  }) => {
    const oldPage = await openHarness(context);
    const newPage = await openHarness(context);
    await recordPeriod(oldPage, "2026-06-14");
    const before = await dumpStores(oldPage);
    const held = await oldPage.evaluateHandle(async () => {
      const reload = Promise.withResolvers<string>();
      const account = await window.localHarness.openAccount({
        onReloadRequired: () => {
          reload.resolve("reload required");
        },
      });
      return { account, reloadSignal: reload.promise };
    });

    const upgraded = await newPage.evaluateHandle(() =>
      window.localHarness.openAccount({
        migrations: window.localHarness.nextMigrations,
      }),
    );

    expect(await held.evaluate(({ reloadSignal }) => reloadSignal)).toBe(
      "reload required",
    );
    expect(
      await held.evaluate(({ account }) =>
        account.recordPeriodStart({ start: "2026-07-20" }),
      ),
    ).toEqual({ kind: "storage-failed", code: "unavailable" });
    expect(await upgraded.evaluate((account) => account.readPeriods())).toEqual(
      { kind: "read", value: before.periods },
    );
    expect(
      await newPage.evaluate(() =>
        window.localHarness.dumpStores(window.localHarness.nextMigrations),
      ),
    ).toEqual(before);
  });

  test("concurrent corrections of one period from two pages commit once and conflict once", async ({
    context,
  }) => {
    const validated = Promise.withResolvers<undefined>();
    let waiting = 0;
    await context.exposeFunction("bothValidated", () => {
      waiting += 1;
      if (waiting === 2) {
        validated.resolve(undefined);
      }
      return validated.promise;
    });
    const pages = [await openHarness(context), await openHarness(context)];
    const [first] = pages as [Page, Page];
    const { id } = await recordPeriod(first, "2026-06-14");
    const correct = (page: Page, start: string) =>
      page.evaluate(
        async (input) => {
          const account = await window.localHarness.openAccount({
            probes: { afterValidation: () => window.bothValidated() },
          });
          return account.correctPeriodDates({ ...input, expectedRevision: 1 });
        },
        { id, start },
      );

    const results = await Promise.all(
      pages.map((page, index) => correct(page, `2026-06-1${String(index)}`)),
    );

    const committed = results.filter(({ kind }) => kind === "committed");
    const refused = results.filter(({ kind }) => kind !== "committed");
    expect(committed).toEqual([
      {
        kind: "committed",
        dataRevision: 2,
        value: { id, revision: 2, start: expect.any(String) as unknown },
      },
    ]);
    expect(refused).toEqual([{ kind: "conflict", reason: "stale-revision" }]);
    const after = await dumpStores(first);
    expect(after.periods).toEqual(
      committed.map((result) => "value" in result && result.value),
    );
    expect(after.meta).toEqual([expect.objectContaining({ dataRevision: 2 })]);
  });

  test("commands racing a sign-out in another page commit before the fence or return fenced, and both pages learn access ended", async ({
    context,
  }) => {
    const committing = Promise.withResolvers<undefined>();
    await context.exposeFunction("firstCommitted", () => {
      committing.resolve(undefined);
    });
    const signingOut = await openHarness(context);
    const recording = await openHarness(context);
    const open = (page: Page) =>
      page.evaluateHandle(async () => {
        const ended = Promise.withResolvers<string>();
        const account = await window.localHarness.openMarkedTestAccount({
          onAccessEnded: () => {
            ended.resolve("access ended");
          },
        });
        return { account, accessEnded: ended.promise };
      });
    const first = await open(signingOut);
    const second = await open(recording);

    const racing = second.evaluate(async ({ account }) => {
      const recorded = await account.recordPeriodStart({ start: "2026-06-01" });
      if (recorded.kind !== "committed") {
        throw new Error(`test period was not recorded: ${recorded.kind}`);
      }
      await window.firstCommitted();
      const kinds: string[] = [];
      while (kinds.length < 2000 && !kinds.includes("fenced")) {
        const edits = [1, 2, 3].map((later) =>
          account.setPeriodEnd({
            id: recorded.value.id,
            expectedRevision: kinds.length + later,
            end: "2026-06-04",
          }),
        );
        kinds.push(...(await Promise.all(edits)).map(({ kind }) => kind));
      }
      return kinds;
    });
    await committing.promise;
    expect(await signingOut.evaluate(() => window.localHarness.signOut())).toBe(
      "ended",
    );
    const kinds = await racing;

    const commits = kinds.filter((kind) => kind === "committed").length;
    expect(kinds).toEqual([
      ...Array<string>(commits).fill("committed"),
      ...Array<string>(kinds.length - commits).fill("fenced"),
    ]);
    expect(kinds.at(-1)).toBe("fenced");
    const after = await dumpStores(recording);
    expect(after.periods).toEqual([
      expect.objectContaining({ revision: commits + 1 }),
    ]);
    expect(after.meta).toEqual([
      expect.objectContaining({ dataRevision: commits + 1, signedOut: true }),
    ]);
    for (const page of [first, second]) {
      expect(await page.evaluate(({ accessEnded }) => accessEnded)).toBe(
        "access ended",
      );
    }
  });
});
