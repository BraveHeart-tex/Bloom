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

function addLayoutMissingInJsdom() {
  Object.assign(Element.prototype, { scrollIntoView: () => undefined });
  Object.assign(globalThis, {
    matchMedia: (media: string) =>
      Object.assign(new EventTarget(), {
        media,
        matches: media === "(prefers-reduced-motion: reduce)",
      }),
    ResizeObserver: class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  });
}

if (expect.getState().testPath?.endsWith(".test.tsx")) {
  const { teardown } = await builtinEnvironments.jsdom.setup(globalThis, {});
  addLayoutMissingInJsdom();
  afterAll(async () => {
    await finishQueuedReactWork();
    await teardown(globalThis);
  });
}
