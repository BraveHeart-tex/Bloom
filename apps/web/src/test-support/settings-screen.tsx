import type { OpenedProps } from "../app/access-state.ts";
import { useHistory } from "../app/history.ts";
import { Settings } from "../app/settings.tsx";
import type { AccountSession } from "../local";
import { fakeReadiness } from "./fake-readiness.ts";

const doNothing = () => undefined;
const finish = () => Promise.resolve();

export function SettingsScreen({
  account,
  signOut = finish,
  readiness = fakeReadiness("ready"),
}: {
  readonly account: AccountSession;
  readonly readiness?: ReturnType<typeof fakeReadiness>;
  readonly signOut?: OpenedProps["access"]["signOut"];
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
    signOut,
    isOnline: () => true,
    close: doNothing,
  };
  const history = useHistory(account);
  return (
    <Settings
      access={access}
      view={view}
      history={history}
      readiness={readiness}
    />
  );
}
