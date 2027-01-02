import { useState, type RefObject } from "react";
import type { AccountSession, PeriodHistory } from "../local";
import { monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";
import { problemWith, SaveActions, usePeriodSave } from "./period-saving.tsx";

export type RecordedPeriod = PeriodHistory["periods"][number];

export function PeriodDateForm({
  account,
  isSavingRef,
  periods,
  ending,
  onSaved,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly periods: PeriodHistory["periods"];
  readonly ending: RecordedPeriod;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}) {
  const today = useToday(account);
  const [day, setDay] = useState(ending.end ?? today);
  const dates = { start: ending.start, end: day };
  const saving = usePeriodSave({
    isSavingRef,
    command: () =>
      account.setPeriodEnd({
        id: ending.id,
        expectedRevision: ending.revision,
        end: day,
      }),
    explain: (refusal) =>
      problemWith(refusal, dates, `${monthDay(day)} is`, account.today()),
    onSaved,
  });
  const { problem, clearProblem } = saving;

  return (
    <>
      <Month
        today={today}
        periods={periods.filter(({ id }) => id !== ending.id)}
        chosen={day}
        other={{ date: ending.start, name: "first day" }}
        joined={problem && !problem.canRetry ? undefined : dates}
        isRefused={problem !== undefined}
        onChoose={(date) => {
          setDay(date);
          clearProblem();
        }}
      />
      <SaveActions name="Save last day" saving={saving} onCancel={onCancel} />
    </>
  );
}
