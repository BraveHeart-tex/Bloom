import type { CalendarDate, Period } from "@bloom/domain";
import { useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { PlusIcon } from "#ui/icons";
import type { AccountSession } from "../local";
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
  const done = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [opening, setOpening] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const period = periods.find((recorded) => isInPeriod(day, recorded));
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-3.5 pr-4 pl-6">
        <DrawerTitle>{weekdayDate(day, "short")}</DrawerTitle>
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
              setIsSaved(false);
              setOpening(opening + 1);
              setIsRecording(true);
            }}
          >
            <PlusIcon />
            Record period
          </Button>
        )}
      </section>
      <p role="status" aria-live="polite" className="sr-only">
        {isSaved && "Saved"}
      </p>
      <Drawer open={isRecording} onOpenChange={setIsRecording}>
        <DrawerContent
          className="gap-3.5 px-6 pt-3.5 pb-[max(0.5rem,var(--inset-bottom))]"
          finalFocus={() =>
            returnTo.current?.isConnected ? returnTo.current : done.current
          }
        >
          <DrawerTitle>Record period</DrawerTitle>
          <RecordPeriodForm
            key={opening}
            account={account}
            firstDay={day}
            onCancel={() => {
              setIsRecording(false);
            }}
            onSaved={() => {
              returnTo.current = done.current;
              setIsRecording(false);
              setIsSaved(true);
            }}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}

const recordedDates = ({ start, end }: Period) =>
  end ? dateRange(start, end, "short") : `Started ${monthDay(start, "short")}`;
