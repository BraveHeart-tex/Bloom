import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, spottingLogged } from "./scenes.ts";

const account = accountOf(spottingLogged);

export function MarksSpottingLogged() {
  return <BuiltCalendar account={account} />;
}
