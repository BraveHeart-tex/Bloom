import { useState, type RefObject } from "react";
import type { Period } from "@bloom/domain";
import type { AccountSession, PeriodHistory } from "../local";
import { monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";
import {
  problemWith,
  SaveActions,
  type Split,
  usePeriodSave,
} from "./period-saving.tsx";

export type RecordedPeriod = PeriodHistory["periods"][number];

export function PeriodDateForm({
  account,
  isSavingRef,
  periods,
  ending,
  onSaved,
  onSplit,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly periods: PeriodHistory["periods"];
  readonly ending?: RecordedPeriod | undefined;
  readonly onSaved: () => void;
  readonly onSplit: (dates: Period, split: Split) => void;
  readonly onCancel: () => void;
}) {
  const today = useToday(account);
  const [day, setDay] = useState(today);
  const dates = ending ? { start: ending.start, end: day } : { start: day };
  const saving = usePeriodSave({
    isSavingRef,
    command: () =>
      ending
        ? account.setPeriodEnd({
            id: ending.id,
            expectedRevision: ending.revision,
            end: day,
          })
        : account.recordPeriodStart(dates),
    explain: (refusal) => problemWith(refusal, dates, `${monthDay(day)} is`),
    onSaved,
    onSplit: (split) => {
      onSplit(dates, split);
    },
  });
  const { problem, clearProblem } = saving;

  return (
    <>
      <Month
        today={today}
        periods={periods}
        chosen={day}
        joined={problem && !problem.canRetry ? undefined : dates}
        isRefused={problem !== undefined}
        onChoose={(date) => {
          setDay(date);
          clearProblem();
        }}
      />
      <SaveActions
        name={ending ? "Save last day" : "Save period"}
        saving={saving}
        onCancel={onCancel}
      />
    </>
  );
}
