import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, onlyToday } from "./scenes.ts";

const account = accountOf(onlyToday);

export function MarksOnlyToday() {
  return <BuiltCalendar account={account} />;
}
