import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect } from "react";
import type { AccountSession } from "../../src/local";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab, TodayTab } from "../tabs.tsx";

const none: readonly string[] = [];

interface BuiltProps {
  readonly account: AccountSession;
  readonly taps?: readonly string[];
}

function useTaps(taps: readonly string[]) {
  useEffect(() => {
    const left = [...taps];
    const tapNext = () => {
      const top =
        [...document.querySelectorAll("[role=dialog]")].at(-1) ?? document;
      const button = [...top.querySelectorAll("button")].find(
        (button) =>
          left[0] !== undefined &&
          (button.ariaLabel ?? button.textContent).startsWith(left[0]),
      );
      if (!button) return;
      left.shift();
      button.click();
    };
    const changes = new MutationObserver(tapNext);
    changes.observe(document.body, { childList: true, subtree: true });
    tapNext();
    return () => {
      changes.disconnect();
    };
  }, [taps]);
}

export function BuiltToday({ account, taps = none }: BuiltProps) {
  useTaps(taps);
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}

export function BuiltCalendar({ account, taps = none }: BuiltProps) {
  useTaps(taps);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
    </ShellFrame>
  );
}
