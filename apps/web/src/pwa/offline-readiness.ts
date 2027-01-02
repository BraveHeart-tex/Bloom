import type { AssetRequest } from "./worker-request.ts";

export type Readiness = "not-yet" | "preparing" | "ready" | "failed";

export interface OfflineReadiness {
  readonly current: () => Readiness;
  readonly subscribe: (listener: () => void) => () => void;
  readonly tryAgain: () => void;
}

type WorkerContainer = Pick<
  ServiceWorkerContainer,
  "controller" | "register" | "addEventListener"
>;

function hasEveryAsset(worker: ServiceWorker, request: AssetRequest) {
  return new Promise<boolean>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => {
      port1.close();
      resolve(data === true);
    };
    worker.postMessage(request, [port2]);
  });
}

export const withoutWorker: OfflineReadiness = {
  current: () => "not-yet",
  subscribe: () => () => undefined,
  tryAgain: () => undefined,
};

export function offlineReadiness(
  workers: WorkerContainer,
): OfflineReadiness & { readonly prepare: () => Promise<void> } {
  let readiness: Readiness = "not-yet";
  let latestQuestion: symbol | undefined;
  const listeners = new Set<() => void>();

  const become = (next: Readiness) => {
    readiness = next;
    for (const listener of [...listeners]) listener();
  };

  const askController = async (worker: ServiceWorker) => {
    const question = Symbol("question");
    latestQuestion = question;
    const isComplete = await hasEveryAsset(
      worker,
      readiness === "preparing" ? "restore-assets" : "check-assets",
    );
    if (latestQuestion === question && workers.controller === worker)
      become(isComplete ? "ready" : "failed");
  };

  const followInstall = ({ active, installing }: ServiceWorkerRegistration) => {
    if (active?.state === "activated") {
      become("not-yet");
    } else if (installing) {
      become("preparing");
      installing.addEventListener("statechange", () => {
        if (installing.state === "redundant" && !workers.controller)
          become("failed");
      });
    }
  };

  const prepare = async () => {
    if (workers.controller) void askController(workers.controller);
    try {
      const registration = await workers.register("/service-worker.js", {
        updateViaCache: "none",
      });
      if (!workers.controller) followInstall(registration);
      await registration.update().catch(() => undefined);
    } catch {
      if (!workers.controller) become("failed");
    }
  };

  workers.addEventListener("controllerchange", () => {
    if (workers.controller) void askController(workers.controller);
    else become("not-yet");
  });

  return {
    current: () => readiness,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tryAgain: () => {
      become("preparing");
      void prepare();
    },
    prepare,
  };
}
