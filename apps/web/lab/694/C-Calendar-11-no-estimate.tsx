import { webRoutes } from "@bloom/contracts/web-routes";
import { Calendar } from "../../src/app/calendar.tsx";
import { useHistory } from "../../src/app/history.ts";
import { accountOf } from "../632/scenes.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { noEstimate } from "./scenes.ts";

const account = accountOf(noEstimate);

export function StripsNoEstimate() {
  const history = useHistory(account);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <Calendar account={account} history={history} />
    </ShellFrame>
  );
}
