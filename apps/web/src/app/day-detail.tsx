import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { PlusIcon } from "#ui/icons";
import type { AccountSession } from "../local";
import { dateRange, monthDay, useToday, weekdayDate } from "./dates.ts";
import { DeletePeriod } from "./delete-period.tsx";
import { isInPeriod } from "./month.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";
import { RecordPeriodForm } from "./record-period-form.tsx";

type PeriodSheet =
  | { readonly kind: "record" }
  | { readonly kind: "edit" | "delete"; readonly period: RecordedPeriod };

type Outcome = "Saved" | "Period deleted";

export function DayDetail({
  account,
  periods,
  day,
  onDone,
}: {
  readonly account: AccountSession;
  readonly periods: readonly RecordedPeriod[];
  readonly day: CalendarDate;
  readonly onDone: () => void;
}) {
  const today = useToday(account);
  const done = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [sheet, setSheet] = useState<PeriodSheet>({ kind: "record" });
  const [opening, setOpening] = useState(0);
  const [announced, setAnnounced] = useState<Outcome>();
  const open = (next: PeriodSheet, opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setAnnounced(undefined);
    setOpening(opening + 1);
    setSheet(next);
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
  };
  const finish = (outcome: Outcome) => {
    returnTo.current = done.current;
    close();
    setAnnounced(outcome);
  };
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
          <div className="flex items-center gap-2">
            <p className="text-md font-bold text-muted-foreground">
              {period ? recordedDates(period) : "None recorded"}
            </p>
            {period && (
              <Button
                variant="link"
                size="compact"
                className="min-w-11 justify-end px-0 font-black underline"
                onClick={({ currentTarget }) => {
                  open({ kind: "edit", period }, currentTarget);
                }}
              >
                Edit
              </Button>
            )}
          </div>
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
              open({ kind: "record" }, currentTarget);
            }}
          >
            <PlusIcon />
            Record period
          </Button>
        )}
      </section>
      <p role="status" aria-live="polite" className="sr-only">
        {announced}
      </p>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent
          popupRef={popup}
          className={cn(
            "px-6",
            sheet.kind === "delete"
              ? "gap-5 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
              : "gap-3.5 pt-3.5 pb-[max(0.625rem,var(--inset-bottom))] short:gap-3 short:pt-3 short:[&>:last-child]:gap-1",
          )}
          finalFocus={() =>
            returnTo.current?.isConnected ? returnTo.current : done.current
          }
        >
          <div
            className={cn(
              "flex items-center justify-between gap-3",
              sheet.kind === "delete" && "-mb-4",
            )}
          >
            <DrawerTitle>{titles[sheet.kind]}</DrawerTitle>
            {sheet.kind === "edit" && (
              <Button
                variant="link"
                size="compact"
                className="-my-1.75 px-0 font-black text-destructive underline"
                onClick={() => {
                  flushSync(() => {
                    setSheet({ kind: "delete", period: sheet.period });
                  });
                  popup.current?.focus();
                }}
              >
                Delete period
              </Button>
            )}
          </div>
          {sheet.kind === "delete" ? (
            <DeletePeriod
              key={opening}
              account={account}
              period={sheet.period}
              onCancel={close}
              onDeleted={() => {
                finish("Period deleted");
              }}
            />
          ) : (
            <RecordPeriodForm
              key={opening}
              account={account}
              firstDay={day}
              editing={sheet.kind === "edit" ? sheet.period : undefined}
              onCancel={close}
              onSaved={() => {
                finish("Saved");
              }}
            />
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

const titles = {
  record: "Record period",
  edit: "Edit period",
  delete: "Delete this period?",
};

const recordedDates = ({ start, end }: Period) =>
  end ? dateRange(start, end, "short") : `Started ${monthDay(start, "short")}`;
