import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, headsUpOver } from "./scenes.ts";

const account = accountOf(headsUpOver);

export function MarksHeadsUpOver() {
  return <BuiltCalendar account={account} />;
}
