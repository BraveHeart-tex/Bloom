import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { lateAccount } from "./story.ts";

const account = lateAccount();

export function SentenceLate() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}
