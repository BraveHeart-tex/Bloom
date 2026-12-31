import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";

const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-08"), end: date("2026-12-12") }],
});
const taps = ["Previous month"];

export function PastMonthNoMarks() {
  useTaps(taps);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
    </ShellFrame>
  );
}
