import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";
import { farAwayAccount } from "./story.ts";

const none: readonly string[] = [];

export function FarAwayToday({
  taps = none,
}: {
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  return (
    <ShellFrame account={farAwayAccount} path={webRoutes.today}>
      <TodayTab account={farAwayAccount} />
    </ShellFrame>
  );
}
