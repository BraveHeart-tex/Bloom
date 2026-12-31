import type { AccountSession } from "../local";
import { cycleLengthChoice } from "./length-choices.ts";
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
      {...cycleLengthChoice}
      days={days}
      note={average}
      set={account.setCycleLength}
      clear={account.clearCycleLength}
    />
  );
}
