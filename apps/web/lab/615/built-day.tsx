import type { DailyObservation } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useState } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const day = date("2026-12-03");
const period = { start: date("2026-12-01"), end: date("2026-12-05") };
const periods = [{ id: "synthetic-period-1", revision: 1, ...period }];

export function BuiltDay({
  logged,
  startsAt,
  tapped,
}: {
  readonly logged?: Pick<DailyObservation, "symptoms" | "mood">;
  readonly startsAt: "Symptoms" | "Mood";
  readonly tapped?: string;
}) {
  const [account] = useState(() =>
    accountWith({
      today: date("2026-12-22"),
      periods: [period],
      observations: logged ? [{ date: day, ...logged }] : [],
    }),
  );
  useEffect(() => {
    const shown = new MutationObserver(() => {
      const tiles = document.querySelector(
        `[role=dialog] [role=group][aria-label=${startsAt}]`,
      );
      if (!tiles) return;
      shown.disconnect();
      requestAnimationFrame(() => {
        if (tapped)
          [...tiles.querySelectorAll("button")]
            .find(({ textContent }) => textContent.startsWith(tapped))
            ?.click();
        tiles.parentElement?.scrollIntoView({ block: "start" });
      });
    });
    shown.observe(document.body, { childList: true, subtree: true });
    return () => {
      shown.disconnect();
    };
  }, [startsAt, tapped]);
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
