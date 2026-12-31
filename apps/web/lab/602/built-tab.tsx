import { webRoutes } from "@bloom/contracts/web-routes";
import type { AccountSession } from "../../src/local";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab, TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";

const none: readonly string[] = [];

interface BuiltProps {
  readonly account: AccountSession;
  readonly taps?: readonly string[];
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
