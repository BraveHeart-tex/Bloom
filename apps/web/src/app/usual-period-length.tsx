import { longestUsualPeriodLength } from "@bloom/domain";
import type { AccountSession } from "../local";
import { LengthSetting } from "./length-setting.tsx";

export function UsualPeriodLength({
  account,
  days,
}: {
  readonly account: AccountSession;
  readonly days: number | undefined;
}) {
  return (
    <LengthSetting
      name="Usual period length"
      explanation="From the first day to the last, both included."
      min={1}
      max={longestUsualPeriodLength}
      startsOn={4}
      days={days}
      set={account.setUsualPeriodLength}
      clear={account.clearUsualPeriodLength}
    />
  );
}
