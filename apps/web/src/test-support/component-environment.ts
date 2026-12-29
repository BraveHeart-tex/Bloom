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

function addScrollMissingInJsdom() {
  Object.assign(Element.prototype, { scrollIntoView: () => undefined });
}

if (expect.getState().testPath?.endsWith(".test.tsx")) {
  const { teardown } = await builtinEnvironments.jsdom.setup(globalThis, {});
  addScrollMissingInJsdom();
  afterAll(async () => {
    await finishQueuedReactWork();
    await teardown(globalThis);
  });
}
