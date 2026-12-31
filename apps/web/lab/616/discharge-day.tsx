import type { ComponentProps } from "react";
import type { DailyObservation } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useState } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const day = date("2026-12-03");
const doNothing = () => undefined;

export function DischargeDay({
  discharge,
  tap,
}: {
  readonly discharge: NonNullable<DailyObservation["discharge"]>;
  readonly tap?: string;
}) {
  const [account] = useState(() =>
    accountWith({
      today: date("2026-12-22"),
      periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
      observations: [{ date: day, discharge }],
    }),
  );
  useEffect(() => {
    const showDischarge = () => {
      const card = [...document.querySelectorAll("[role=dialog] h3")].find(
        ({ textContent }) => textContent === "Discharge",
      )?.parentElement;
      if (!card) return;
      shown.disconnect();
      if (tap) {
        [...card.querySelectorAll("button")]
          .find(({ textContent }) => textContent.startsWith(tap))
          ?.click();
      }
      requestAnimationFrame(() => {
        card.scrollIntoView({ block: "end" });
      });
    };
    const shown = new MutationObserver(showDischarge);
    shown.observe(document.body, { childList: true, subtree: true });
    return () => {
      shown.disconnect();
    };
  }, [tap]);
  const drawer: ComponentProps<typeof DayDetailDrawer> = {
    isOpen: true,
    opening: 0,
    onClose: doNothing,
    account,
    periods: [
      {
        id: "synthetic-period-1",
        revision: 1,
        start: date("2026-12-01"),
        end: date("2026-12-05"),
      },
    ],
    gaps: [],
    day,
  };
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
      <DayDetailDrawer {...drawer} />
    </ShellFrame>
  );
}
