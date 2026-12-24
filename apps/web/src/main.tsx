import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app.tsx";
import { openLocalStore } from "./local";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("Missing #root element");
}

const opening = openLocalStore().openMarkedAccount();

createRoot(root).render(
  <StrictMode>
    <App opening={opening} />
  </StrictMode>,
);
