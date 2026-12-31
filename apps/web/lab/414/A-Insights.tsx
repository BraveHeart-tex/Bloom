import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { InsightsTab } from "../tabs.tsx";

const account = accountWith({
  today: date("2026-12-22"),
  periods: [
    { start: date("2026-06-14") },
    { start: date("2026-07-11"), end: date("2026-07-15") },
    { start: date("2026-08-10"), end: date("2026-08-13") },
    { start: date("2026-09-05"), end: date("2026-09-10") },
    { start: date("2026-10-07"), end: date("2026-10-11") },
    { start: date("2026-11-09"), end: date("2026-11-13") },
    { start: date("2026-12-08"), end: date("2026-12-12") },
  ],
  gaps: [
    {
      kind: "between",
      earlier: "synthetic-period-4",
      later: "synthetic-period-5",
    },
  ],
});

export function FitsThePhoneInsights() {
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      <InsightsTab account={account} />
    </ShellFrame>
  );
}
