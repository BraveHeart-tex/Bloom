import { useHistory } from "../../src/app/history.ts";
import { BuiltSettings } from "../built-settings.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({ today: date("2026-12-31") });

export function LengthNotSet() {
  return <BuiltSettings account={account} history={useHistory(account)} />;
}
