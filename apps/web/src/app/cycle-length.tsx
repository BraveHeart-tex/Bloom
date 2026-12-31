import { longestSetCycleLength, shortestSetCycleLength } from "@bloom/domain";
import type { AccountSession } from "../local";
import { LengthSetting } from "./length-setting.tsx";

export function CycleLength({
  account,
  days,
  average,
}: {
  readonly account: AccountSession;
  readonly days: number | undefined;
  readonly average: string | undefined;
}) {
  return (
    <LengthSetting
      name="Cycle length"
      explanation="From the start of one period to the next."
      min={shortestSetCycleLength}
      max={longestSetCycleLength}
      startsOn={28}
      days={days}
      note={average}
      set={account.setCycleLength}
      clear={account.clearCycleLength}
    />
  );
}
