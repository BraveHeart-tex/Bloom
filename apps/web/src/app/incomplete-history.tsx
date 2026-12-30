import { addDays, gapId } from "@bloom/domain";
import type { ReactNode, RefObject } from "react";
import { DrawerDescription, DrawerTitle } from "#ui/drawer";
import type { AccountSession, GapSide } from "../local";
import { monthDay } from "./dates.ts";
import { type HistoryTime, historyTimeName } from "./history-time.ts";
import {
  markProblem,
  removeMarkProblem,
  SaveActions,
  usePeriodSave,
} from "./period-saving.tsx";

interface HistorySheetProps {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly time: HistoryTime;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}

export function MarkHistory({
  account,
  isSavingRef,
  time: { anchor, days },
  onSaved,
  onCancel,
}: HistorySheetProps) {
  const saving = usePeriodSave({
    isSavingRef,
    command: () => account.markHistoryGap({ anchor }),
    explain: markProblem,
    onSaved,
  });
  return (
    <>
      <DrawerTitle>Don’t remember the dates?</DrawerTitle>
      <Explanation>{markQuestion(days)}</Explanation>
      <SaveActions
        name="Mark as incomplete"
        saving={saving}
        onCancel={onCancel}
      />
    </>
  );
}

export function RemoveHistoryMark({
  account,
  isSavingRef,
  time: { anchor, days },
  onSaved,
  onCancel,
}: HistorySheetProps) {
  const saving = usePeriodSave({
    isSavingRef,
    command: () => account.removeHistoryGap({ id: gapId(anchor) }),
    explain: removeMarkProblem,
    onSaved,
  });
  return (
    <>
      <DrawerTitle>Remove this mark?</DrawerTitle>
      <Explanation>
        Bloom will treat {nameInSentence(days)} as complete again.
      </Explanation>
      <SaveActions name="Remove mark" saving={saving} onCancel={onCancel} />
    </>
  );
}

function Explanation({ children }: { readonly children: ReactNode }) {
  return (
    <DrawerDescription className="-mt-3 leading-[1.45] text-muted-foreground">
      {children}
    </DrawerDescription>
  );
}

function markQuestion(days: GapSide): string {
  const { afterDay, beforeDay } = days;
  if (afterDay && beforeDay) {
    const first = monthDay(addDays(afterDay, 1));
    const last = monthDay(addDays(beforeDay, -1));
    const when =
      first === last ? `on ${first}` : `between ${first} and ${last}`;
    return `If you had a period ${when}, mark that time as incomplete. Bloom won’t count it as one cycle.`;
  }
  const had = beforeDay ? "periods" : "a period";
  return `If you had ${had} ${openEnd(days)}, mark that time as incomplete. No dates needed.`;
}

const nameInSentence = (days: GapSide) =>
  days.afterDay && days.beforeDay
    ? historyTimeName(days)
    : `the time ${openEnd(days)}`;

function openEnd(days: GapSide): string {
  const name = historyTimeName(days);
  return name.charAt(0).toLowerCase() + name.slice(1);
}
