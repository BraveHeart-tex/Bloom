import { webRoutes } from "@bloom/contracts/web-routes";
import { useState } from "react";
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
  const [shown, setShown] = useState(date("2026-11-01"));
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <Calendar account={account} history={{ ...history, shown, setShown }} />
    </ShellFrame>
  );
}
