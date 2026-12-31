import { webRoutes } from "@bloom/contracts/web-routes";
import type { ReactNode } from "react";
import { Route, Router, Routes } from "react-router";
import type { OpenedProps } from "../../src/app/access-state.ts";
import { useHistory } from "../../src/app/history.ts";
import { Settings } from "../../src/app/settings.tsx";
import { accountWith, date } from "../fixtures.ts";
import { Inserted } from "./inserted.tsx";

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

const beforeYourData = (host: HTMLElement) => {
  const last = document.querySelector("main > section + section");
  if (!last) return false;
  last.before(host);
  return true;
};
const afterEverything = (host: HTMLElement) => {
  const main = document.querySelector("main");
  if (!main?.querySelector("section")) return false;
  main.append(host);
  return true;
};

export function DraftSettings({
  isLast = false,
  children,
}: {
  readonly isLast?: boolean;
  readonly children: ReactNode;
}) {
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
            />
          }
        />
      </Routes>
      <Inserted place={isLast ? afterEverything : beforeYourData}>
        {children}
      </Inserted>
    </Router>
  );
}
