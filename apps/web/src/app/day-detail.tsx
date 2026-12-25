import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "#ui/button";
import { PlusIcon } from "#ui/icons";
import type { AccountSession } from "../local";
import { sheetClassName } from "./class-names.ts";
import { dateRange, monthDay, useToday, weekdayDate } from "./dates.ts";
import { isInPeriod } from "./month.tsx";
import { RecordPeriodForm } from "./record-period-form.tsx";

export function DayDetail({
  account,
  periods,
  day,
  onDone,
}: {
  readonly account: AccountSession;
  readonly periods: readonly Period[];
  readonly day: CalendarDate;
  readonly onDone: () => void;
}) {
  const today = useToday(account);
  const sheet = useRef<HTMLDialogElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const close = () => sheet.current?.close();
  const period = periods.find((recorded) => isInPeriod(day, recorded));
  return (
    <>
      {/* CONSTRAINT: WebKit leaves a modal dialog focusable behind the one it opened. */}
      <div className="flex flex-col" inert={isRecording}>
        <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
        <div className="flex items-center justify-between gap-3 pt-3.5 pr-4 pl-6">
          <h2
            id="day-detail-title"
            className="text-4xl leading-[1.15] font-black"
          >
            {weekdayDate(day, "short")}
          </h2>
          <Button
            ref={done}
            variant="secondary"
            size="compact"
            className="px-5 font-black"
            onClick={onDone}
          >
            Done
          </Button>
        </div>
        <section
          aria-labelledby="day-detail-period"
          className="flex flex-col gap-3 px-6 pt-6.5"
        >
          <div className="flex min-h-11 items-center justify-between">
            <h3 id="day-detail-period" className="text-2xl font-black">
              Period
            </h3>
            <p className="text-md font-bold text-muted-foreground">
              {period ? recordedDates(period) : "None recorded"}
            </p>
          </div>
          {period ? (
            !period.end && (
              <p className="leading-[1.45] text-muted-foreground">
                Last day not recorded yet.
              </p>
            )
          ) : day > today ? (
            <p className="leading-[1.45] text-muted-foreground">
              You can record a period here from {monthDay(day)}.
            </p>
          ) : (
            <Button
              variant="outline"
              onClick={({ currentTarget }) => {
                returnTo.current = currentTarget;
                flushSync(() => {
                  setIsSaved(false);
                  setIsRecording(true);
                });
                sheet.current?.showModal();
                sheet.current?.focus();
              }}
            >
              <PlusIcon />
              Record period
            </Button>
          )}
        </section>
      </div>
      <p role="status" className="sr-only">
        {isSaved && "Saved"}
      </p>
      <dialog
        ref={sheet}
        tabIndex={-1}
        className={cn(
          sheetClassName,
          "gap-3.5 pb-[max(0.5rem,var(--inset-bottom))]",
        )}
        aria-labelledby="record-period-title"
        onClose={() => {
          flushSync(() => {
            setIsRecording(false);
          });
          const opener = returnTo.current;
          (opener?.isConnected ? opener : done.current)?.focus();
        }}
      >
        {isRecording && (
          <>
            <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
            <h2
              id="record-period-title"
              className="text-4xl leading-[1.15] font-black"
            >
              Record period
            </h2>
            <RecordPeriodForm
              account={account}
              firstDay={day}
              onCancel={close}
              onSaved={() => {
                returnTo.current = done.current;
                close();
                setIsSaved(true);
              }}
            />
          </>
        )}
      </dialog>
    </>
  );
}

const recordedDates = ({ start, end }: Period) =>
  end ? dateRange(start, end, "short") : `Started ${monthDay(start, "short")}`;
