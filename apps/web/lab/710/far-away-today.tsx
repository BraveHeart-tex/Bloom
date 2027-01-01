import { webRoutes } from "@bloom/contracts/web-routes";
import type { AccountSession } from "../../src/local";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";
import { farAwayAccount } from "./story.ts";

const none: readonly string[] = [];

export function FarAwayToday({
  account = farAwayAccount,
  taps = none,
}: {
  readonly account?: AccountSession;
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}
