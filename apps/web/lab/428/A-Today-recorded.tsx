import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
});

export function TodayRecorded() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}
