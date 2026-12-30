import { webRoutes } from "@bloom/contracts/web-routes";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const day = date("2026-12-03");
const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
  observations: [
    {
      date: day,
      flow: "medium",
      spotting: "no-spotting-noticed",
      symptoms: { "cramps-pain": "moderate", headache: "unspecified" },
      mood: ["calm", "sad"],
      discharge: ["creamy"],
    },
  ],
});
const periods = [
  {
    id: "synthetic-period-1",
    revision: 1,
    start: date("2026-12-01"),
    end: date("2026-12-05"),
  },
];

export function OpenCardsLogged() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
      <DayDetailDrawer
        isOpen
        opening={0}
        onClose={() => undefined}
        account={account}
        periods={periods}
        gaps={[]}
        day={day}
      />
    </ShellFrame>
  );
}
