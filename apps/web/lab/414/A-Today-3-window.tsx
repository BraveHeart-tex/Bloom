import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith, date } from "../fixtures.ts";

const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-11-28"), end: date("2026-12-02") }],
  possibleStart: {
    first: date("2026-12-24"),
    last: date("2026-12-28"),
    basis: { kind: "starting-cycle" },
  },
});

export function FitsThePhoneToday() {
  return <BuiltToday account={account} />;
}
