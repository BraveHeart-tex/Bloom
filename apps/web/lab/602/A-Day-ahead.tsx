import { BuiltCalendar } from "./built-tab.tsx";
import { midPeriod } from "./story.ts";

const taps = ["31Thursday, December 31", "31Thursday, December 31"];

export function DayAheadFrame() {
  return <BuiltCalendar account={midPeriod} taps={taps} />;
}
