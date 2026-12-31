import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, fullDay } from "./scenes.ts";

const account = accountOf(fullDay);
const taps = ["18Friday, December 18"];

export function MarksFullDay() {
  return <BuiltCalendar account={account} taps={taps} />;
}
