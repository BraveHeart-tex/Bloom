import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const day = date("2026-12-03");
const period = { start: date("2026-12-01"), end: date("2026-12-05") };
const account = accountWith({
  today: date("2026-12-22"),
  periods: [period],
  observations: [
    {
      date: day,
      symptoms: {
        "cramps-pain": "severe",
        "lower-back-pain": "moderate",
        "leg-pain": "mild",
        headache: "unspecified",
      },
    },
  ],
});
const periods = [{ id: "synthetic-period-1", revision: 1, ...period }];

export function FourAcrossSymptoms() {
  useEffect(() => {
    const shown = new MutationObserver(() => {
      const tiles = document.querySelector(
        "[role=dialog] [role=group][aria-label=Symptoms]",
      );
      const tile = [...(tiles?.querySelectorAll("button") ?? [])].find(
        ({ textContent }) => textContent.startsWith("Lower back pain"),
      );
      if (!tile) return;
      shown.disconnect();
      requestAnimationFrame(() => {
        tile.click();
        tiles?.parentElement?.scrollIntoView({ block: "start" });
      });
    });
    shown.observe(document.body, { childList: true, subtree: true });
    return () => {
      shown.disconnect();
    };
  }, []);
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
