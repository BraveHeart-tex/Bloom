import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import {
  type ComponentProps,
  type RefObject,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { CloseIcon, PlusIcon } from "#ui/icons";
import { Toast, Toaster } from "#ui/toast";
import type { AccountSession } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { dateRange, monthDay, useToday, weekdayDate } from "./dates.ts";
import { type DayAutosave, dayAutosave } from "./day-autosave.ts";
import {
  DayLogging,
  type LoggingField,
  NotSavedAlert,
  SaveStatus,
  undoableChangeText,
} from "./day-logging.tsx";
import { DeletePeriod } from "./delete-period.tsx";
import { isInPeriod } from "./month.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";
import { OverlapQuestion } from "./overlap-question.tsx";
import { RefusedBadge } from "./period-saving.tsx";
import { type PeriodEntry, RecordPeriodForm } from "./record-period-form.tsx";

type PeriodSheet =
  | { readonly kind: "dates"; readonly entry: PeriodEntry }
  | { readonly kind: "delete"; readonly period: RecordedPeriod }
  | {
      readonly kind: "overlap";
      readonly entry: PeriodEntry;
      readonly recorded: readonly RecordedPeriod[];
    };

type Outcome = "Saved" | "Period deleted";

interface DayDetailProps {
  readonly account: AccountSession;
  readonly periods: readonly RecordedPeriod[];
  readonly day: CalendarDate;
  readonly initialField?: LoggingField | undefined;
}

export function DayDetailDrawer({
  isOpen,
  opening,
  onClose,
  account,
  periods,
  day,
  initialField,
  ...focus
}: DayDetailProps &
  Pick<
    ComponentProps<typeof DrawerContent>,
    "popupRef" | "initialFocus" | "finalFocus"
  > & {
    readonly isOpen: boolean;
    readonly opening: number;
    readonly onClose: () => void;
  }) {
  const autosave = useRef<DayAutosave>(null);
  const isOperationRunning = () => autosave.current?.isRunning() ?? false;
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(_, change) => {
        if (isOperationRunning()) change.cancel();
        else onClose();
      }}
      disablePointerDismissal
    >
      <DrawerContent
        size="full"
        className="scroll-pt-21 scroll-pb-27.5 pb-[max(1.25rem,var(--inset-bottom))]"
        {...focus}
      >
        <DayDetail
          key={opening}
          account={account}
          periods={periods}
          day={day}
          initialField={initialField}
          autosaveRef={autosave}
          onDone={() => {
            if (!isOperationRunning()) onClose();
          }}
        />
      </DrawerContent>
    </Drawer>
  );
}

function DayDetail({
  account,
  periods,
  day,
  onDone,
  initialField,
  autosaveRef,
}: DayDetailProps & {
  readonly onDone: () => void;
  readonly autosaveRef: RefObject<DayAutosave | null>;
}) {
  const today = useToday(account);
  const [autosave] = useState(() => dayAutosave(account, day));
  useImperativeHandle(autosaveRef, () => autosave, [autosave]);
  const seen = useSyncExternalStore(autosave.subscribe, autosave.read);
  const log = seen === "storage-failed" || day > today ? undefined : seen;
  const done = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [sheet, setSheet] = useState<PeriodSheet>({
    kind: "dates",
    entry: { dates: { start: day } },
  });
  const [unsaved, setUnsaved] = useState<readonly PeriodEntry[]>([]);
  const [opening, setOpening] = useState(0);
  const [announced, setAnnounced] = useState<{
    readonly outcome: Outcome;
    readonly opening: number;
  }>();
  const open = (entry: PeriodEntry, opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setAnnounced(undefined);
    setOpening(opening + 1);
    setSheet({ kind: "dates", entry });
    setUnsaved([]);
    setIsOpen(true);
  };
  const show = (next: PeriodSheet, waiting = unsaved) => {
    flushSync(() => {
      setOpening(opening + 1);
      setSheet(next);
      setUnsaved(waiting);
    });
    popup.current?.focus();
  };
  const editRecorded = (period: RecordedPeriod, entry: PeriodEntry) => {
    const waiting = unsaved.find((other) => other.period?.id === period.id);
    show({ kind: "dates", entry: waiting ?? { period, dates: period } }, [
      entry,
      ...unsaved.filter((other) => other !== waiting),
    ]);
  };
  const close = () => {
    setIsOpen(false);
  };
  const finish = (outcome: Outcome) => {
    autosave.endUndo();
    setAnnounced({ outcome, opening });
    const [entry, ...waiting] = unsaved;
    if (entry) {
      show({ kind: "dates", entry }, waiting);
      return;
    }
    returnTo.current = done.current;
    close();
  };
  const changeText = log?.change && undoableChangeText(log.change);
  const undo = () => {
    done.current?.focus({ preventScroll: true });
    setAnnounced(undefined);
    void autosave.undo();
  };
  const editing = sheet.kind === "dates" ? sheet.entry.period : undefined;
  const period = periods.find((recorded) => isInPeriod(day, recorded));
  return (
    <>
      <div className="sticky top-0 z-10 shrink-0 rounded-t-3xl bg-background pt-3.5 pr-4 pb-1 pl-6">
        <div className="flex items-center justify-between gap-3">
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
        <p
          role="status"
          aria-live="polite"
          aria-atomic="false"
          className="mt-0.5 h-5 text-sm font-extrabold"
        >
          <SaveStatus status={log?.status} />
          {announced && (
            <span key={announced.opening} className="sr-only">
              {announced.outcome}
            </span>
          )}
        </p>
      </div>
      <div
        aria-hidden="true"
        className="sticky top-21 z-9 -mb-px h-px shrink-0 bg-border"
      />
      <div
        aria-hidden="true"
        className="relative z-9 -mb-px h-px shrink-0 bg-background"
      />
      <div className="flex flex-col gap-3 px-5 pb-19">
        <section
          aria-labelledby="day-detail-period"
          className="flex flex-col gap-3 px-1"
        >
          <div className="flex min-h-11 items-center justify-between">
            <h3 id="day-detail-period" className="text-2xl font-black">
              Period
            </h3>
            <div className="flex items-center gap-1.25">
              <p className="text-md font-bold text-muted-foreground">
                {period ? recordedDates(period) : "None recorded"}
              </p>
              {period && (
                <Button
                  variant="link"
                  size="compact"
                  className="-mr-3.5 font-black underline"
                  onClick={({ currentTarget }) => {
                    open({ period, dates: period }, currentTarget);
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
              You can log this day or record a period from {monthDay(day)}.
            </p>
          ) : (
            <Button
              variant="outline"
              onClick={({ currentTarget }) => {
                open({ dates: { start: day } }, currentTarget);
              }}
            >
              <PlusIcon />
              Record period
            </Button>
          )}
        </section>
        {log && (
          <DayLogging
            initialField={initialField}
            log={log}
            choose={(key, value) => {
              setAnnounced(undefined);
              autosave.choose(key, value);
            }}
            chooseDischarge={(value, isPressed) => {
              setAnnounced(undefined);
              autosave.chooseDischarge(value, isPressed);
            }}
          />
        )}
        {seen === "storage-failed" && (
          <FailureMessage failure="storage-failed" />
        )}
      </div>
      {log && (
        <NotSavedAlert
          log={log}
          onRetry={() => {
            done.current?.focus();
            setAnnounced(undefined);
            autosave.retry();
          }}
        />
      )}
      {log?.change && changeText && (
        <Toaster key={log.change.undo.changeRevision}>
          <Toast title={changeText} action="Undo" onAction={undo} />
        </Toaster>
      )}
      {log?.undoProblem && (
        <div
          role="alert"
          className="fixed inset-x-5 bottom-[max(0.75rem,var(--inset-bottom))] z-10 flex min-h-17 items-center gap-3 rounded-2xl bg-card py-2.5 pr-3 pl-3.5 text-card-foreground shadow-floating ring-2 ring-destructive"
        >
          <RefusedBadge className="size-8 text-base" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-extrabold">Not undone</p>
            {log.undoProblem === "changed" && (
              <p className="text-sm font-semibold text-muted-foreground">
                This day changed in another tab.
              </p>
            )}
          </div>
          {log.undoProblem === "changed" ? (
            <Button
              aria-label="Close"
              variant="secondary"
              size="icon"
              onClick={() => {
                done.current?.focus({ preventScroll: true });
                autosave.dismissUndoProblem();
              }}
            >
              <CloseIcon />
            </Button>
          ) : (
            <Button
              size="compact"
              className="px-5 font-black shadow-none"
              onClick={undo}
            >
              Retry
            </Button>
          )}
        </div>
      )}
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent
          popupRef={popup}
          className={cn(
            "px-6",
            sheet.kind !== "dates"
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
              sheet.kind !== "dates" && "-mb-4",
            )}
          >
            <DrawerTitle>{titleOf(sheet)}</DrawerTitle>
            {editing && (
              <Button
                variant="link"
                size="compact"
                className="-my-1.75 -mr-3.5 font-black text-destructive underline"
                onClick={() => {
                  show({ kind: "delete", period: editing });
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
          ) : sheet.kind === "overlap" ? (
            <OverlapQuestion
              entered={sheet.entry.dates}
              enteredName={sheet.entry.period ? "Changed dates" : "New entry"}
              recorded={sheet.recorded}
              onEditEntered={() => {
                show({ kind: "dates", entry: sheet.entry });
              }}
              onEditRecorded={(recorded) => {
                editRecorded(recorded, sheet.entry);
              }}
              onCancel={close}
            />
          ) : (
            <RecordPeriodForm
              key={opening}
              account={account}
              entry={sheet.entry}
              onCancel={close}
              onOverlap={(dates, recorded) => {
                show({
                  kind: "overlap",
                  entry: { ...sheet.entry, dates },
                  recorded,
                });
              }}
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

function titleOf(sheet: PeriodSheet) {
  switch (sheet.kind) {
    case "dates":
      return sheet.entry.period ? "Edit period" : "Record period";
    case "delete":
      return "Delete this period?";
    case "overlap":
      return "These dates overlap";
  }
}

const recordedDates = ({ start, end }: Period) =>
  end ? dateRange(start, end, "short") : `Started ${monthDay(start, "short")}`;
