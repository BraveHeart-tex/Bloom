import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import { synthetic } from "./encounters.ts";

const account = accountWith({
  ...synthetic,
  isSexualActivityOn: true,
  encounterDates: [
    date("2026-12-10"),
    date("2026-12-12"),
    date("2026-12-18"),
    date("2026-12-20"),
  ],
});

export function CalendarPresence() {
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
    </ShellFrame>
  );
}
