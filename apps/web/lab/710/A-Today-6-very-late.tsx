import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { veryLateAccount } from "./story.ts";

export function SentenceVeryLate() {
  return (
    <ShellFrame account={veryLateAccount} path={webRoutes.today}>
      <TodayTab account={veryLateAccount} />
    </ShellFrame>
  );
}
