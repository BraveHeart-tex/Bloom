import type { AccountSession } from "../local";
import { usualPeriodLengthChoice } from "./length-choices.ts";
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
      {...usualPeriodLengthChoice}
      days={days}
      set={account.setUsualPeriodLength}
      clear={account.clearUsualPeriodLength}
    />
  );
}
