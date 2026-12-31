import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import { day, periods, synthetic } from "./encounters.ts";

const doNothing = () => undefined;
const account = accountWith({ ...synthetic, isSexualActivityOn: true });

export function BuiltDay({ tap }: { readonly tap?: string }) {
  useEffect(() => {
    const tapOnce = () => {
      const button = [...document.querySelectorAll("button")].find(
        ({ textContent }) => textContent === tap,
      );
      if (!button) return;
      shown.disconnect();
      button.click();
    };
    const shown = new MutationObserver(tapOnce);
    shown.observe(document.body, { childList: true, subtree: true });
    return () => {
      shown.disconnect();
    };
  }, [tap]);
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
