import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { apiClient } from "./api/client.ts";
import { accessState } from "./app/access-state.ts";
import { App } from "./app/app.tsx";
import { takeSignInFailure } from "./app/sign-in-failure.ts";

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

createRoot(root).render(
  <StrictMode>
    <App access={access} />
  </StrictMode>,
);
