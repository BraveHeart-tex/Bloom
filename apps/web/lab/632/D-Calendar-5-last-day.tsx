import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, lastDay } from "./scenes.ts";

const account = accountOf(lastDay);

export function MarksLastDay() {
  return <BuiltCalendar account={account} />;
}
