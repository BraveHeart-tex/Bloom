import { webRoutes } from "@bloom/contracts/web-routes";
import { Calendar } from "../../src/app/calendar.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
  logged: [
    { date: date("2026-12-10"), hasSpotting: true, hasOther: false },
    { date: date("2026-12-17"), hasSpotting: false, hasOther: true },
    { date: date("2026-12-18"), hasSpotting: true, hasOther: true },
  ],
});

export function FitsThePhoneDecember() {
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <Calendar account={account} />
    </ShellFrame>
  );
}
