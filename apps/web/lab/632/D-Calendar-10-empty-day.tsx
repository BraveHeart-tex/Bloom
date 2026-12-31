import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, emptyDay } from "./scenes.ts";

const account = accountOf(emptyDay);
const taps = ["14Monday, December 14"];

export function MarksEmptyDay() {
  return <BuiltCalendar account={account} taps={taps} />;
}
