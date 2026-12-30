import { addDays } from "@bloom/domain";
import type { Period } from "@bloom/domain";
import { useState, type RefObject } from "react";
import { DrawerDescription, DrawerTitle } from "#ui/drawer";
import type { AccountSession, GapAnswers } from "../local";
import { dateRange, monthDay } from "./dates.ts";
import { Segments } from "./day-choices.tsx";
import { GapSwatch } from "./gap-swatch.tsx";
import {
  problemWith,
  SaveActions,
  type Split,
  usePeriodSave,
} from "./period-saving.tsx";
import { type PeriodEntry, savePeriod } from "./record-period-form.tsx";

type Side = "earlier" | "later";
type SideDays = NonNullable<Split["sides"][Side]>;

const choices = [
  { value: "still-incomplete", label: "Still incomplete" },
  { value: "complete", label: "Complete" },
] as const;

export const splitQuestionClassName =
  "gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))] short:gap-4 short:pt-4";

export function SplitQuestion({
  account,
  isSavingRef,
  entry,
  split: { gapId, sides },
  onSaved,
  onOverlap,
  onSplit,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly entry: PeriodEntry;
  readonly split: Split;
  readonly onSplit: (split: Split) => void;
  readonly onCancel: () => void;
} & Pick<Parameters<typeof usePeriodSave>[0], "onSaved" | "onOverlap">) {
  const [answers, setAnswers] = useState<Omit<GapAnswers, "gapId">>({});
  const saving = usePeriodSave({
    isSavingRef,
    command: () => savePeriod(account, entry, { gapId, ...answers }),
    explain: (refusal) =>
      problemWith(refusal, entry.dates, "Your dates and answers are"),
    onSaved,
    onOverlap,
    onSplit,
  });
  const isUnanswered = (side: Side) =>
    sides[side] !== undefined && answers[side] === undefined;
  const sideRow = (side: Side) => {
    const days = sides[side];
    if (!days) return undefined;
    const name = sideName(days);
    return (
      <li className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4">
        <div className="flex items-center gap-3">
          <GapSwatch />
          <p className="text-lg font-black">{name}</p>
        </div>
        <Segments
          name={name}
          choices={choices}
          chosen={answers[side]}
          unsaved={undefined}
          className="text-md [&_[data-pressed]]:font-bold"
          onChoose={(answer) => {
            setAnswers({ ...answers, [side]: answer });
            saving.clearProblem();
          }}
        />
      </li>
    );
  };
  return (
    <>
      <DrawerTitle>Is your history still incomplete?</DrawerTitle>
      <DrawerDescription className="-mt-3 leading-[1.45] text-muted-foreground">
        {sides.earlier && sides.later
          ? "This period splits the time you marked. Is anything missing on either side?"
          : "This period fills part of the time you marked. Is anything still missing?"}
      </DrawerDescription>
      <ul className="divide-y divide-border rounded-xl bg-card-muted">
        {sideRow("earlier")}
        <li className="flex min-h-13 items-center gap-3 px-4 py-2">
          <span
            aria-hidden="true"
            className="h-5 w-7.5 shrink-0 rounded-full bg-primary"
          />
          <p className="text-lg font-black">
            {periodName(entry.dates)}{" "}
            <span className="block text-xs font-extrabold text-muted-foreground">
              {entry.period ? "Changed dates" : "New entry"}
            </span>
          </p>
        </li>
        {sideRow("later")}
      </ul>
      <SaveActions
        name="Save period"
        saving={saving}
        isDisabled={isUnanswered("earlier") || isUnanswered("later")}
        onCancel={onCancel}
      />
    </>
  );
}

const periodName = ({ start, end }: Period) =>
  end ? dateRange(start, end) : `Started ${monthDay(start)}`;

function sideName({ afterDay, beforeDay }: SideDays): string {
  if (!beforeDay) return afterDay ? `After ${monthDay(afterDay)}` : "";
  return afterDay
    ? dateRange(addDays(afterDay, 1), addDays(beforeDay, -1))
    : `Before ${monthDay(beforeDay)}`;
}
