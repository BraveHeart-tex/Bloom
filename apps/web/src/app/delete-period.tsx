import type { RefObject } from "react";
import type { AccountSession } from "../local";
import { dateRange } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";
import { deleteProblem, SaveActions, usePeriodSave } from "./period-saving.tsx";

export function DeletePeriod({
  account,
  isSavingRef,
  period: { id, revision, start, end = start },
  onDeleted,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly period: RecordedPeriod;
  readonly onDeleted: () => void;
  readonly onCancel: () => void;
}) {
  const dates = dateRange(start, end);
  const saving = usePeriodSave({
    isSavingRef,
    command: () => account.deletePeriod({ id, expectedRevision: revision }),
    explain: (refusal) => deleteProblem(refusal, dates),
    onSaved: onDeleted,
  });
  return (
    <>
      <p className="leading-[1.45] text-muted-foreground">
        {dates} will be removed from your history. This can’t be undone.
      </p>
      <SaveActions
        name="Delete period"
        variant="destructive"
        saving={saving}
        onCancel={onCancel}
      />
    </>
  );
}
