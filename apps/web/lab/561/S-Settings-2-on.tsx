import { webRoutes } from "@bloom/contracts/web-routes";
import { Route, Router, Routes } from "react-router";
import type { OpenedProps } from "../../src/app/access-state.ts";
import { useHistory } from "../../src/app/history.ts";
import { Settings } from "../../src/app/settings.tsx";
import { accountWith, readinessAt } from "../fixtures.ts";
import { synthetic } from "./encounters.ts";

const account = accountWith({ ...synthetic, isSexualActivityOn: true });
const readiness = readinessAt("ready");
const doNothing = () => undefined;
const finish = () => Promise.resolve();

const access: Omit<OpenedProps["access"], "view"> = {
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

export function SettingsOn() {
  const { sexualActivity, usualPeriodLength } = useHistory(account);
  const view: OpenedProps["view"] = {
    kind: "opened",
    account,
    session: "valid",
    problem: undefined,
    attempt: 0,
  };
  return (
    <Router location={webRoutes.settings} navigator={navigator}>
      <Routes>
        <Route
          path={webRoutes.settings}
          element={
            <Settings
              access={{ ...access, view: () => view }}
              view={view}
              sexualActivity={sexualActivity}
              usualPeriodLength={usualPeriodLength}
              readiness={readiness}
            />
          }
        />
      </Routes>
    </Router>
  );
}
