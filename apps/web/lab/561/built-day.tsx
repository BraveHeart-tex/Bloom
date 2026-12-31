import type { SexualEncounter } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useState } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import { day, periods, synthetic } from "./encounters.ts";

const doNothing = () => undefined;

export function BuiltDay({
  encounters = [],
  taps = [],
}: {
  readonly encounters?: readonly SexualEncounter[];
  readonly taps?: readonly string[];
}) {
  const [account] = useState(() =>
    accountWith({ ...synthetic, isSexualActivityOn: true, encounters }),
  );
  useEffect(() => {
    const waiting = [...taps];
    const tapNext = () => {
      const sheet = [...document.querySelectorAll("[role=dialog]")].at(-1);
      const button = [...(sheet?.querySelectorAll("button") ?? [])].find(
        ({ textContent }) => waiting[0] && textContent.startsWith(waiting[0]),
      );
      if (!button) return;
      waiting.shift();
      if (waiting.length === 0) shown.disconnect();
      button.click();
    };
    const shown = new MutationObserver(tapNext);
    shown.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    return () => {
      shown.disconnect();
    };
  }, [taps]);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
      <DayDetailDrawer
        isOpen
        opening={0}
        onClose={doNothing}
        account={account}
        periods={periods}
        gaps={[]}
        day={day}
      />
    </ShellFrame>
  );
}
