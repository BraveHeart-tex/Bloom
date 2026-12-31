import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { InsightsTab } from "../tabs.tsx";
import { today } from "./history.ts";

const account = accountWith({ today });

export function NothingRecorded() {
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      <InsightsTab account={account} />
    </ShellFrame>
  );
}
