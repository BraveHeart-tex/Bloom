import { calendarMonth, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { AnimatePresence } from "motion/react";
import { type RefObject, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent } from "#ui/drawer";
import type { AccountSession, PeriodHistory } from "../local";
import { Fading } from "../motion/in-place.tsx";
import {
  type HistoryTime,
  historyTimeOf,
  isMarkedIncomplete,
} from "./history-time.ts";
import { MarkHistory } from "./incomplete-history.tsx";
import { recordedDays } from "./month.tsx";
import { questionSheetClassName } from "./split-question.tsx";

interface ShownMonth {
  readonly shown: CalendarDate;
  readonly today: CalendarDate;
  readonly periods: PeriodHistory["periods"];
  readonly gaps: PeriodHistory["gaps"];
}

export function EmptyMonth({
  account,
  firstDay,
  ...month
}: ShownMonth & {
  readonly account: AccountSession;
  readonly firstDay: RefObject<HTMLButtonElement | null>;
}) {
  const time = unmarkedTimeOf(month);
  const [asked, setAsked] = useState<HistoryTime>();
  const [opening, setOpening] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [askedIn, setAskedIn] = useState(month.shown);
  if (askedIn !== month.shown) {
    setAskedIn(month.shown);
    setAsked(undefined);
    setIsOpen(false);
    setIsSaved(false);
  }
  const returnTo = useRef<HTMLButtonElement>(null);
  const isSavingRef = useRef(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
  };
  return (
    <>
      {/* CONSTRAINT: an open dialog hides only what was mounted when it opened, so this stays mounted for a line that returns behind day detail. */}
      <div className="contents">
        <AnimatePresence initial={false}>
          {time && (
            <Fading
              key={month.shown}
              leavingSpeed="fade-out"
              className="flex flex-col items-center self-stretch text-center"
            >
              <p className="text-md font-semibold text-muted-foreground">
                No period recorded in{" "}
                {formatCalendarDate(month.shown, { month: "long" })}.
              </p>
              <Button
                variant="link"
                size="compact"
                className="font-black underline"
                onClick={({ currentTarget }) => {
                  returnTo.current = currentTarget;
                  setIsSaved(false);
                  setAsked(time);
                  setOpening(opening + 1);
                  setIsOpen(true);
                }}
              >
                Don’t remember the dates?
              </Button>
            </Fading>
          )}
        </AnimatePresence>
      </div>
      {(time ?? asked) && (
        <p role="status" aria-live="polite" className="sr-only">
          {isSaved && "Saved"}
        </p>
      )}
      <Drawer
        open={isOpen}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
      >
        <DrawerContent
          className={questionSheetClassName}
          finalFocus={() =>
            returnTo.current?.isConnected ? returnTo.current : firstDay.current
          }
        >
          {asked && (
            <MarkHistory
              key={opening}
              account={account}
              isSavingRef={isSavingRef}
              time={asked}
              onCancel={close}
              onSaved={() => {
                returnTo.current = firstDay.current;
                setIsSaved(true);
                close();
              }}
            />
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

export const isMonthEmpty = (month: ShownMonth) =>
  unmarkedTimeOf(month) !== undefined;

function unmarkedTimeOf({ shown, today, periods, gaps }: ShownMonth) {
  const { days } = calendarMonth(shown);
  const last = days.at(-1);
  if (!last || last >= today || recordedDays(days, periods).includes(true))
    return undefined;
  const time = historyTimeOf(last, periods);
  return isMarkedIncomplete(time, gaps) ? undefined : time;
}
