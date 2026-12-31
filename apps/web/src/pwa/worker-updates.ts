type WorkerContainer = Pick<ServiceWorkerContainer, "register">;

export function keepWorkerUpdated(workers: WorkerContainer): () => void {
  const check = async () => {
    try {
      const registration = await workers.register("/service-worker.js", {
        updateViaCache: "none",
      });
      await registration.update();
    } catch {
      return;
    }
  };
  const checkWhenShown = () => {
    if (document.visibilityState === "visible") void check();
  };
  checkWhenShown();
  document.addEventListener("visibilitychange", checkWhenShown);
  return () => {
    document.removeEventListener("visibilitychange", checkWhenShown);
  };
}
