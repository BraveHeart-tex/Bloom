import { useHistory } from "../../src/app/history.ts";
import { BuiltSettings } from "../built-settings.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({
  today: date("2026-12-31"),
  periods: ["2026-08-20", "2026-09-20", "2026-10-21", "2026-11-21"].map(
    (start) => ({ start: date(start) }),
  ),
});

export function WheelNotSet() {
  return <BuiltSettings account={account} history={useHistory(account)} />;
}
