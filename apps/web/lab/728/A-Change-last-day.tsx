import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({
  today: date("2026-12-31"),
  periods: [{ start: date("2026-12-31"), end: date("2027-01-04") }],
});
const taps = ["Change last day"];

export function BandChangeLastDay() {
  return <BuiltToday account={account} taps={taps} />;
}
