import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, firstDay } from "./scenes.ts";

const account = accountOf(firstDay);

export function MarksFirstDay() {
  return <BuiltCalendar account={account} />;
}
