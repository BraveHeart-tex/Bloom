import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, periodDay } from "./scenes.ts";

const account = accountOf(periodDay);
const taps = ["10Thursday, December 10"];

export function MarksPeriodDay() {
  return <BuiltCalendar account={account} taps={taps} />;
}
