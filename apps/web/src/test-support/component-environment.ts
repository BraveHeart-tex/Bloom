import { afterAll, expect } from "vitest";
import { builtinEnvironments } from "vitest/runtime";

if (expect.getState().testPath?.endsWith(".test.tsx")) {
  const { teardown } = await builtinEnvironments.jsdom.setup(globalThis, {});
  afterAll(() => teardown(globalThis));
}
