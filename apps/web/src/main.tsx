import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { apiClient } from "./api/client.ts";
import { accessState } from "./app/access-state.ts";
import { App } from "./app/app.tsx";
import { takeSignInFailure } from "./app/sign-in-failure.ts";
import { MotionProvider } from "./motion/motion-provider.tsx";
import { offlineReadiness, withoutWorker } from "./pwa/offline-readiness.ts";
import {
  keepWorkerUpdated,
  waitingWorkerSwitch,
} from "./pwa/worker-updates.ts";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("Missing #root element");
}

const access = accessState({
  api: apiClient(),
  openPage: (path) => {
    window.location.assign(path);
  },
  isOnline: () => window.navigator.onLine,
  signInFailure: takeSignInFailure(),
});
const opened = access.open();

void opened.then(access.refresh);
window.addEventListener("online", () => {
  void opened.then(access.refresh);
});

let readiness = withoutWorker;
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const prepared = offlineReadiness(navigator.serviceWorker);
  const switchToWaiting = waitingWorkerSwitch(navigator.serviceWorker, () => {
    window.location.reload();
  });
  keepWorkerUpdated(
    () => {
      void prepared.prepare();
    },
    () => {
      void switchToWaiting();
    },
  );
  readiness = prepared;
}

createRoot(root).render(
  <StrictMode>
    <MotionProvider>
      <App access={access} readiness={readiness} />
    </MotionProvider>
  </StrictMode>,
);
