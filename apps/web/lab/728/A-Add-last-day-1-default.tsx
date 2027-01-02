import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({
  today: date("2027-01-12"),
  periods: [
    { start: date("2026-11-14"), end: date("2026-11-18") },
    { start: date("2026-12-12"), end: date("2026-12-16") },
    { start: date("2027-01-08") },
  ],
});
const taps = ["Add last day"];

export function BandAddLastDay() {
  return <BuiltToday account={account} taps={taps} />;
}
