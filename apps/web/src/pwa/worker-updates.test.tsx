import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { keepWorkerUpdated } from "./worker-updates.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

function showPage(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

function start(update: () => Promise<ServiceWorkerRegistration>) {
  const register = vi.fn(() =>
    Promise.resolve({ update } as ServiceWorkerRegistration),
  );
  onTestFinished(keepWorkerUpdated({ register }));
  return register;
}

const settled = async () => {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
};

test("the worker is checked for an update on start and on each resume", async () => {
  const update = vi.fn(() => Promise.resolve({} as ServiceWorkerRegistration));
  const register = start(update);
  await settled();
  expect(register).toHaveBeenCalledWith("/service-worker.js", {
    updateViaCache: "none",
  });
  expect(update).toHaveBeenCalledTimes(1);

  showPage("hidden");
  await settled();
  expect(update).toHaveBeenCalledTimes(1);

  showPage("visible");
  await settled();
  expect(update).toHaveBeenCalledTimes(2);
});

test("a check that fails offline is repeated on the next resume", async () => {
  const update = vi.fn(() => Promise.reject(new TypeError("offline")));
  start(update);
  await settled();
  showPage("visible");
  await settled();
  expect(update).toHaveBeenCalledTimes(2);
});
