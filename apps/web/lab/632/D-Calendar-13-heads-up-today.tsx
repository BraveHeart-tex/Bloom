import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, headsUpToday } from "./scenes.ts";

const account = accountOf(headsUpToday);

export function MarksHeadsUpToday() {
  return <BuiltCalendar account={account} />;
}
