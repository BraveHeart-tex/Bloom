import { expect, test } from "vitest";
import { fullSteps, runSteps } from "./verify.ts";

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

test("runs every step in order", () => {
  const { started, run } = recorder();

  expect(runSteps(fullSteps, run)).toBe(0);

  expect(started).toEqual(order);
});

test("stops at the first failing step with its exit code", () => {
  const { started, run } = recorder({ "pnpm typecheck": 2, "pnpm lint": 1 });

  expect(runSteps(fullSteps, run)).toBe(2);

  expect(started).toEqual(order.slice(0, 4));
});
