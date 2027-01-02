import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { holdUpdate } from "./update-hold.ts";
import { keepWorkerUpdated, waitingWorkerSwitch } from "./worker-updates.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

function showPage(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

test("the worker is checked on start and on each return, and only a return switches to a waiting one", () => {
  const check = vi.fn();
  const switchToWaiting = vi.fn();
  onTestFinished(keepWorkerUpdated(check, switchToWaiting));
  expect(check).toHaveBeenCalledTimes(1);

  showPage("hidden");
  expect(check).toHaveBeenCalledTimes(1);
  expect(switchToWaiting).not.toHaveBeenCalled();

  showPage("visible");
  expect(check).toHaveBeenCalledTimes(2);
  expect(switchToWaiting).toHaveBeenCalledTimes(1);
});

function device({ isWaiting }: { readonly isWaiting: boolean }) {
  const postMessage = vi.fn();
  const registration = { waiting: isWaiting ? { postMessage } : null };
  const workers = Object.assign(new EventTarget(), {
    getRegistration: () =>
      Promise.resolve(registration as unknown as ServiceWorkerRegistration),
  });
  const reload = vi.fn();
  return {
    postMessage,
    reload,
    returnToApp: waitingWorkerSwitch(workers, reload),
    takeControl: () => {
      registration.waiting = null;
      workers.dispatchEvent(new Event("controllerchange"));
    },
  };
}

test("a first install that takes control never reloads the page", async () => {
  const { postMessage, reload, returnToApp, takeControl } = device({
    isWaiting: false,
  });
  await returnToApp();
  takeControl();
  await returnToApp();
  expect(postMessage).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

test("an edit started while the worker activates delays the one reload to the next return without it", async () => {
  const { postMessage, reload, returnToApp, takeControl } = device({
    isWaiting: true,
  });
  await returnToApp();
  expect(postMessage).toHaveBeenCalledTimes(1);
  const release = holdUpdate();
  onTestFinished(release);
  takeControl();
  await returnToApp();
  expect(reload).not.toHaveBeenCalled();

  release();
  await returnToApp();
  await returnToApp();
  expect(reload).toHaveBeenCalledTimes(1);
});
