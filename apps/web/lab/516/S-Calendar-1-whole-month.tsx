import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect } from "react";
import { Calendar } from "../../src/app/calendar.tsx";
import { useHistory } from "../../src/app/history.ts";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { logged, periods, today } from "./stretches.ts";

const account = accountWith({
  today,
  periods,
  gaps: [
    {
      kind: "between",
      earlier: "synthetic-period-1",
      later: "synthetic-period-2",
    },
  ],
  logged,
});

export function CueWholeMonth() {
  const history = useHistory(account);
  const { setPlace } = history;
  useEffect(() => {
    setPlace({ shown: date("2026-11-01") });
  }, [setPlace]);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <Calendar account={account} history={history} />
    </ShellFrame>
  );
}
