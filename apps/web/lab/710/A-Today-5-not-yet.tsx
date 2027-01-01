import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { lateAccount, twoDaysLate } from "./story.ts";

const account = lateAccount(twoDaysLate.today);

export function SentenceNotYet() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}
