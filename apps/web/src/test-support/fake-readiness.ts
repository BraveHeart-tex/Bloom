import type { OfflineReadiness, Readiness } from "../pwa/offline-readiness.ts";

export function fakeReadiness(readiness: Readiness): OfflineReadiness {
  let current = readiness;
  const listeners = new Set<() => void>();
  return {
    current: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tryAgain: () => {
      current = "preparing";
      for (const listener of listeners) listener();
    },
  };
}
