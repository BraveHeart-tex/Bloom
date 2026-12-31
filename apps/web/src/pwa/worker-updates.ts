export function keepWorkerUpdated(check: () => void): () => void {
  const checkWhenShown = () => {
    if (document.visibilityState === "visible") check();
  };
  checkWhenShown();
  document.addEventListener("visibilitychange", checkWhenShown);
  return () => {
    document.removeEventListener("visibilitychange", checkWhenShown);
  };
}
