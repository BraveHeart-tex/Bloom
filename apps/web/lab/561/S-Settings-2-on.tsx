import { useHistory } from "../../src/app/history.ts";
import { BuiltSettings } from "../built-settings.tsx";
import { accountWith } from "../fixtures.ts";
import { synthetic } from "./encounters.ts";

const account = accountWith({ ...synthetic, isSexualActivityOn: true });

export function SettingsOn() {
  return <BuiltSettings account={account} history={useHistory(account)} />;
}
