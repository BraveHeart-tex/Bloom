import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { apiClient } from "./api/client.ts";
import { App } from "./app/app.tsx";
import { sessionFlow } from "./app/session-flow.ts";
import { openLocalStore } from "./local";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("Missing #root element");
}

const store = openLocalStore();
const session = sessionFlow({
  store,
  api: apiClient(),
  openPage: (path) => {
    window.location.assign(path);
  },
});
const opening = store.openMarkedAccount();

void opening.then(session.refresh);
window.addEventListener("online", () => {
  void opening.then(session.refresh);
});

createRoot(root).render(
  <StrictMode>
    <App opening={opening} />
  </StrictMode>,
);
