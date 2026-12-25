import { afterAll, expect } from "vitest";
import { builtinEnvironments } from "vitest/runtime";

if (expect.getState().testPath?.endsWith(".test.tsx")) {
  const { teardown } = await builtinEnvironments.jsdom.setup(globalThis, {});
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    },
  });
  afterAll(() => teardown(globalThis));
}
