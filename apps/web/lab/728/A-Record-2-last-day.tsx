import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({
  today: date("2027-01-11"),
  periods: [
    { start: date("2026-11-14"), end: date("2026-11-18") },
    { start: date("2026-12-12"), end: date("2026-12-16") },
  ],
});
const taps = [
  "Record period",
  "Friday, January 8",
  "Last day",
  "Tuesday, January 12",
];

export function BandLastDay() {
  return <BuiltToday account={account} taps={taps} />;
}
