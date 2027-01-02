import { isUpdateHeld } from "./update-hold.ts";
import type { WorkerRequest } from "./worker-request.ts";

export function keepWorkerUpdated(
  check: () => void,
  switchToWaiting: () => void,
): () => void {
  const isShown = () => document.visibilityState === "visible";
  const returned = () => {
    if (!isShown()) return;
    switchToWaiting();
    check();
  };
  if (isShown()) check();
  document.addEventListener("visibilitychange", returned);
  return () => {
    document.removeEventListener("visibilitychange", returned);
  };
}

export function waitingWorkerSwitch(
  workers: Pick<ServiceWorkerContainer, "getRegistration" | "addEventListener">,
  reload: () => void,
): () => Promise<void> {
  const request: WorkerRequest = "activate-if-only-window";
  let hasAsked = false;
  let isReloadDue = false;

  const reloadUnlessHeld = () => {
    if (!isReloadDue || isUpdateHeld()) return;
    isReloadDue = false;
    reload();
  };

  workers.addEventListener("controllerchange", () => {
    if (!hasAsked) return;
    hasAsked = false;
    isReloadDue = true;
    // CONSTRAINT: an edit can start while the worker activates, so the reload checks for one again.
    reloadUnlessHeld();
  });

  return async () => {
    if (isReloadDue) {
      reloadUnlessHeld();
      return;
    }
    const registration = await workers.getRegistration();
    if (!registration?.waiting || isUpdateHeld()) return;
    hasAsked = true;
    registration.waiting.postMessage(request);
  };
}
