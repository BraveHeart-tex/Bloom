import { webRoutes } from "@bloom/contracts/web-routes";
import { useSyncExternalStore } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import type { OfflineReadiness } from "../pwa/offline-readiness.ts";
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
import { Insights } from "./insights.tsx";
import { Log } from "./placeholders.tsx";
import { Settings } from "./settings.tsx";
import { Shell } from "./shell.tsx";
import { useTabPlaces } from "./tab-places.ts";
import { Today } from "./today.tsx";

export function App({
  access,
  readiness,
}: {
  readonly access: AccessState;
  readonly readiness: OfflineReadiness;
}) {
  const view = useSyncExternalStore(access.subscribe, access.view);
  const startSignIn = () => {
    void access.startSignIn();
  };
  switch (view.kind) {
    case "opening":
      return <OpeningScreen />;
    case "opened":
      return (
        <BrowserRouter useTransitions={false}>
          <ShellRoutes
            key={view.account.accountId}
            access={access}
            view={view}
            readiness={readiness}
          />
        </BrowserRouter>
      );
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

function ShellRoutes({
  access,
  view,
  readiness,
}: OpenedProps & { readonly readiness: OfflineReadiness }) {
  const history = useHistory(view.account);
  const { returnToStart } = useTabPlaces(view.account, history);
  return (
    <Routes>
      <Route
        element={
          <Shell access={access} view={view} onReopenTab={returnToStart} />
        }
      >
        <Route
          path={webRoutes.today}
          element={<Today account={view.account} history={history} />}
        />
        <Route path={webRoutes.log} element={<Log />} />
        <Route
          path={webRoutes.calendar}
          element={<Calendar account={view.account} history={history} />}
        />
        <Route
          path={webRoutes.insights}
          element={<Insights account={view.account} history={history} />}
        />
      </Route>
      <Route
        path={webRoutes.settings}
        element={
          <Settings
            key={view.account.accountId}
            access={access}
            view={view}
            sexualActivity={history.sexualActivity}
            usualPeriodLength={history.usualPeriodLength}
            readiness={readiness}
          />
        }
      />
    </Routes>
  );
}
