import { afterAll, expect } from "vitest";
import { builtinEnvironments } from "vitest/runtime";

declare function setImmediate(callback: () => void): unknown;

const nextSchedulerTurn = () =>
  new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

async function finishQueuedReactWork() {
  const renderTurn = nextSchedulerTurn;
  const passiveEffectsTurn = nextSchedulerTurn;
  await renderTurn();
  await passiveEffectsTurn();
}

if (expect.getState().testPath?.endsWith(".test.tsx")) {
  const { teardown } = await builtinEnvironments.jsdom.setup(globalThis, {});
  afterAll(async () => {
    await finishQueuedReactWork();
    await teardown(globalThis);
  });
}
