import { webRoutes } from "@bloom/contracts/web-routes";
import { Route, Router, Routes } from "react-router";
import type { OpenedProps } from "../../src/app/access-state.ts";
import { useHistory } from "../../src/app/history.ts";
import { Settings } from "../../src/app/settings.tsx";
import type { Readiness } from "../../src/pwa/offline-readiness.ts";
import { accountWith, date, readinessAt } from "../fixtures.ts";

const account = accountWith({ today: date("2026-12-22") });
const doNothing = () => undefined;
const finish = () => Promise.resolve();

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
const navigator = {
  createHref: () => "#",
  go: doNothing,
  push: doNothing,
  replace: doNothing,
};

export function builtSettings(state: Readiness) {
  const readiness = readinessAt(state);
  return function BuiltSettings() {
    const { sexualActivity } = useHistory(account);
    return (
      <Router location={webRoutes.settings} navigator={navigator}>
        <Routes>
          <Route
            path={webRoutes.settings}
            element={
              <Settings
                access={access}
                view={view}
                sexualActivity={sexualActivity}
                readiness={readiness}
              />
            }
          />
        </Routes>
      </Router>
    );
  };
}
