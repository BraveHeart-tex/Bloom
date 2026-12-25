import { useState } from "react";
import type { AccountSession, PeriodHistory } from "../local";
import { monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";
import { problemWith, SaveActions, usePeriodSave } from "./period-saving.tsx";

export type RecordedPeriod = PeriodHistory["periods"][number];

export function PeriodDateForm({
  account,
  periods,
  ending,
  onSaved,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
  readonly ending?: RecordedPeriod | undefined;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}) {
  const today = useToday(account);
  const [day, setDay] = useState(today);
  const dates = ending ? { start: ending.start, end: day } : { start: day };
  const saving = usePeriodSave({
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
