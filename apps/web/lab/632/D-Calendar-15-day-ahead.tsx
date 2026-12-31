import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, dayAhead } from "./scenes.ts";

const account = accountOf(dayAhead);
const taps = ["27Sunday, December 27"];

export function MarksDayAhead() {
  return <BuiltCalendar account={account} taps={taps} />;
}
