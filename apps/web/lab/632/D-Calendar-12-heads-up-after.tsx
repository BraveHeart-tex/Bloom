import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, headsUpAfter } from "./scenes.ts";

const account = accountOf(headsUpAfter);
const taps = ["26Saturday, December 26"];

export function MarksHeadsUpAfter() {
  return <BuiltCalendar account={account} taps={taps} />;
}
