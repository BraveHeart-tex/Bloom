import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { keepWorkerUpdated } from "./worker-updates.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

function showPage(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

test("the worker is checked for an update on start and on each resume", () => {
  const check = vi.fn();
  onTestFinished(keepWorkerUpdated(check));
  expect(check).toHaveBeenCalledTimes(1);

  showPage("hidden");
  expect(check).toHaveBeenCalledTimes(1);

  showPage("visible");
  expect(check).toHaveBeenCalledTimes(2);
});
