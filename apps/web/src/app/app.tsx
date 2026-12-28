import { webRoutes } from "@bloom/contracts/web-routes";
import { useSyncExternalStore } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import "./app.css";
import {
  AccessRemoved,
  OpenFailed,
  OpeningScreen,
  SignIn,
} from "./access-screens.tsx";
import type { AccessState, OpenedProps } from "./access-state.ts";
import { Calendar } from "./calendar.tsx";
import { useHistory } from "./history.ts";
import { Insights, Log } from "./placeholders.tsx";
import { Settings } from "./settings.tsx";
import { Shell } from "./shell.tsx";
import { Today } from "./today.tsx";

export function App({ access }: { readonly access: AccessState }) {
  const view = useSyncExternalStore(access.subscribe, access.view);
  const startSignIn = () => {
    void access.startSignIn();
  };
  switch (view.kind) {
    case "opening":
      return <OpeningScreen />;
    case "opened":
      return <ShellRoutes access={access} view={view} />;
    case "sign-in":
      return (
        <SignIn
          problem={view.problem}
          attempt={view.attempt}
          onContinue={startSignIn}
        />
      );
    case "access-removed":
      return <AccessRemoved onContinue={startSignIn} />;
    case "open-failed":
      return <OpenFailed failure={view.failure} />;
  }
}

function ShellRoutes({ access, view }: OpenedProps) {
  const history = useHistory(view.account);
  return (
    <BrowserRouter useTransitions={false}>
      <Routes>
        <Route element={<Shell access={access} view={view} />}>
          <Route
            path={webRoutes.today}
            element={<Today account={view.account} history={history} />}
          />
          <Route path={webRoutes.log} element={<Log />} />
          <Route
            path={webRoutes.calendar}
            element={<Calendar account={view.account} history={history} />}
          />
          <Route path={webRoutes.insights} element={<Insights />} />
        </Route>
        <Route
          path={webRoutes.settings}
          element={<Settings access={access} view={view} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
