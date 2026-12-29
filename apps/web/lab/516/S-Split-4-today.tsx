import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { SplitSheet, fromToday } from "./draft-split.tsx";
import { account } from "./stretches.ts";

export function SplitToday() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
      <SplitSheet split={fromToday} />
    </ShellFrame>
  );
}
