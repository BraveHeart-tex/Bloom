import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import type { LocalStore } from "../local";
import "./app.css";
import { OpenFailed, OpeningScreen, SignIn } from "./access-screens.tsx";
import { Calendar, Insights, Log, Settings, Today } from "./placeholders.tsx";
import { Shell } from "./shell.tsx";

type Opening = ReturnType<LocalStore["openMarkedAccount"]>;

export function App({ opening }: { readonly opening: Opening }) {
  const [result, setResult] = useState<Awaited<Opening>>();
  useEffect(() => {
    void opening.then(setResult);
  }, [opening]);
  if (result === undefined) {
    return <OpeningScreen />;
  }
  switch (result.kind) {
    case "opened":
      return <ShellRoutes />;
    case "no-access":
    case "fenced":
    case "revoked":
      return <SignIn />;
    case "reload-required":
    case "migration-failed":
    case "storage-failed":
      return <OpenFailed failure={result.kind} />;
  }
}

function ShellRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route path={webRoutes.today} element={<Today />} />
          <Route path={webRoutes.log} element={<Log />} />
          <Route path={webRoutes.calendar} element={<Calendar />} />
          <Route path={webRoutes.insights} element={<Insights />} />
          <Route path={webRoutes.settings} element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
