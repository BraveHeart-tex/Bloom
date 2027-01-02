import type { ReactNode } from "react";
import { Route, Router, Routes } from "react-router";
import type { OpenedProps } from "../src/app/access-state.ts";
import { Shell } from "../src/app/shell.tsx";
import type { AccountSession } from "../src/local";

const doNothing = () => undefined;
const finish = () => Promise.resolve();

const staysOnThisScreen = {
  createHref: () => "#",
  go: doNothing,
  push: doNothing,
  replace: doNothing,
};

export function ShellFrame({
  account,
  path,
  children,
}: {
  readonly account: AccountSession;
  readonly path: string;
  readonly children: ReactNode;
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
    <Router location={path} navigator={staysOnThisScreen}>
      <Routes>
        <Route
          element={
            <Shell
              access={access}
              view={view}
              isInstant
              onReopenTab={doNothing}
            />
          }
        >
          <Route path={path} element={children} />
        </Route>
      </Routes>
    </Router>
  );
}
