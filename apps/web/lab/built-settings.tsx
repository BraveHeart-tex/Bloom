import { webRoutes } from "@bloom/contracts/web-routes";
import { Route, Router, Routes } from "react-router";
import type { OpenedProps } from "../src/app/access-state.ts";
import type { useHistory } from "../src/app/history.ts";
import { Settings } from "../src/app/settings.tsx";
import type { AccountSession } from "../src/local";
import { readinessAt } from "./fixtures.ts";

const doNothing = () => undefined;
const finish = () => Promise.resolve();
const readiness = readinessAt("ready");
const navigator = {
  createHref: () => "#",
  go: doNothing,
  push: doNothing,
  replace: doNothing,
};

export function BuiltSettings({
  account,
  history,
}: {
  readonly account: AccountSession;
  readonly history: ReturnType<typeof useHistory>;
}) {
  const view: OpenedProps["view"] = {
    kind: "opened",
    account,
    session: "valid",
    problem: undefined,
    attempt: 0,
  };
  const access: OpenedProps["access"] = {
    view: () => view,
    subscribe: () => doNothing,
    open: finish,
    refresh: finish,
    startSignIn: finish,
    dismissProblem: doNothing,
    signOut: finish,
    isOnline: () => true,
    close: doNothing,
  };
  return (
    <Router location={webRoutes.settings} navigator={navigator}>
      <Routes>
        <Route
          path={webRoutes.settings}
          element={
            <Settings
              access={access}
              view={view}
              history={history}
              readiness={readiness}
            />
          }
        />
      </Routes>
    </Router>
  );
}
