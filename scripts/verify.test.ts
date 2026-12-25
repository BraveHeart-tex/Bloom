import { expect, test } from "vitest";
import { withTurn } from "./test-queue.ts";
import { fakeQueue, gate } from "./test-support/fake-queue.ts";
import { fullSteps, runFullSteps, runSteps } from "./verify.ts";

const order = [
  "pnpm install --frozen-lockfile",
  "pnpm format:check",
  "pnpm links:check",
  "pnpm typecheck",
  "pnpm types:check",
  "pnpm lint",
  "pnpm knip",
  "pnpm build",
  "pnpm bundle:check",
  "pnpm artifact:check",
  "pnpm outbound:check",
  "pnpm test",
  "pnpm test:browser",
];

function recorder(statuses: Record<string, number> = {}) {
  const started: string[] = [];
  const run = (step: string) => {
    started.push(step);
    return statuses[step] ?? 0;
  };
  return { started, run };
}

test("runs every step in order", async () => {
  const { started, run } = recorder();

  expect(await runSteps(fullSteps, run)).toBe(0);

  expect(started).toEqual(order);
});

test("stops at the first failing step with its exit code", async () => {
  const { started, run } = recorder({ "pnpm typecheck": 2, "pnpm lint": 1 });

  expect(await runSteps(fullSteps, run)).toBe(2);

  expect(started).toEqual(order.slice(0, 4));
});

const unchanged = () => undefined;

test("takes one turn for the Vitest and browser steps, which do not wait for it", async (t) => {
  const { session } = fakeQueue(t);
  const started: string[] = [];
  const others: Promise<unknown>[] = [];
  const run = async (step: string, env: NodeJS.ProcessEnv) => {
    if (step === "pnpm test")
      others.push(
        withTurn(() => {
          started.push("another session");
          return Promise.resolve();
        }, session(2).session),
      );
    if (step.startsWith("pnpm test"))
      await withTurn(() => Promise.resolve(), session(3, env).session);
    started.push(step);
    return 0;
  };

  expect(await runFullSteps(unchanged, run, session(1).session)).toBe(0);
  await Promise.all(others);

  expect(started).toEqual([...order, "another session"]);
});

test("a step that fails before the tests never joins the queue", async (t) => {
  const { session } = fakeQueue(t);
  const { started, run } = recorder({ "pnpm lint": 1 });
  const place = () => {
    throw new Error("joined the queue");
  };

  expect(
    await runFullSteps(unchanged, run, { ...session(1).session, place }),
  ).toBe(1);

  expect(started).toEqual(order.slice(0, 6));
});

test("stops before Vitest when files changed while it waited for its turn", async (t) => {
  const { session } = fakeQueue(t);
  const { started, run } = recorder();
  const holder = gate();
  const running = withTurn(() => holder.opened, session(1).session);
  const { session: waiting } = session(2);
  const changed = () => {
    throw new Error("Files changed");
  };

  const verify = runFullSteps(changed, run, {
    ...waiting,
    progress: holder.open,
  });

  await expect(verify).rejects.toThrow("Files changed");
  await running;
  expect(started).toEqual(order.slice(0, 11));
});
