import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith } from "../fixtures.ts";
import { beforeDay, expectedDay, period } from "./parts.tsx";

const account = accountWith({
  today: beforeDay,
  periods: [period],
  possibleStart: {
    first: expectedDay,
    last: expectedDay,
    basis: { kind: "set-cycle-length", days: 28 },
  },
});

export function WeekExpected() {
  return <BuiltToday account={account} />;
}
