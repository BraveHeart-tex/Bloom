import type { CalendarDate } from "@bloom/domain";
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
import { CloseIcon } from "#ui/icons";
import type { AccountSession, PeriodHistory } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { useToday, weekdayDate } from "./dates.ts";
import { type DayAutosave, dayAutosave } from "./day-autosave.ts";
import {
  DayLogging,
  type LoggingField,
  NotSavedAlert,
  SaveStatus,
  undoableChangeText,
} from "./day-logging.tsx";
import { DeletePeriod } from "./delete-period.tsx";
import { Encounters } from "./encounter-card.tsx";
import {
  type HistoryTime,
  historyTimeOf,
  isMarkedIncomplete,
} from "./history-time.ts";
import { MarkHistory, RemoveHistoryMark } from "./incomplete-history.tsx";
import { BandAlert, BandToast, MessageBand } from "./message-band.tsx";
import { MessagePresence } from "./moving-message.tsx";
import { isInPeriod } from "./month.tsx";
import { PeriodCard } from "./period-card.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";
import { OverlapQuestion } from "./overlap-question.tsx";
import type { Split } from "./period-saving.tsx";
import { type PeriodEntry, RecordPeriodForm } from "./record-period-form.tsx";
import { questionSheetClassName, SplitQuestion } from "./split-question.tsx";
import { useUsualDays } from "./use-projection.ts";

type PeriodSheet =
  | { readonly kind: "dates"; readonly entry: PeriodEntry }
  | { readonly kind: "delete"; readonly period: RecordedPeriod }
  | { readonly kind: "mark"; readonly time: HistoryTime }
  | { readonly kind: "remove-mark"; readonly time: HistoryTime }
  | {
      readonly kind: "split";
      readonly entry: PeriodEntry;
      readonly split: Split;
    }
  | {
      readonly kind: "overlap";
      readonly entry: PeriodEntry;
      readonly recorded: readonly RecordedPeriod[];
    };

type Outcome = "Saved" | "Period deleted" | "Encounter deleted";

interface DayDetailProps {
  readonly account: AccountSession;
  readonly periods: readonly RecordedPeriod[];
  readonly gaps: PeriodHistory["gaps"];
  readonly day: CalendarDate;
  readonly initialField?: LoggingField | undefined;
}

export function DayDetailDrawer({
  isOpen,
  opening,
  onClose,
  account,
  periods,
  gaps,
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
        className="scroll-pt-21 scroll-pb-10 pb-[max(1.25rem,var(--inset-bottom))]"
        {...focus}
      >
        <DayDetail
          key={opening}
          account={account}
          periods={periods}
          gaps={gaps}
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
  gaps,
  day,
  onDone,
  initialField,
  autosaveRef,
}: DayDetailProps & {
  readonly onDone: () => void;
  readonly autosaveRef: RefObject<DayAutosave | null>;
}) {
  const today = useToday(account);
  const usualDays = useUsualDays(account);
  const [autosave] = useState(() => dayAutosave(account, day));
  useImperativeHandle(autosaveRef, () => autosave, [autosave]);
  const seen = useSyncExternalStore(autosave.subscribe, autosave.read);
  const log = seen === "storage-failed" || day > today ? undefined : seen;
  const done = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const lastUsed = useRef<Element>(null);
  const rememberUsed = ({ target }: { readonly target: EventTarget }) => {
    if (target instanceof Element) lastUsed.current = target.closest("button");
  };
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
  const open = (next: PeriodSheet, opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setAnnounced(undefined);
    setOpening(opening + 1);
    setSheet(next);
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
  const isSavingRef = useRef(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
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
  const time = historyTimeOf(day, periods);
  const isMarked = isMarkedIncomplete(time, gaps);
  return (
    <>
      <div className="sticky top-0 z-10 shrink-0 rounded-t-3xl border-b border-border bg-background pt-3.5 pr-4 pb-1 pl-6">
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
        className="flex flex-col gap-3 px-5 pt-3 pb-5"
        onClickCapture={rememberUsed}
        onFocusCapture={rememberUsed}
      >
        <PeriodCard
          day={day}
          today={today}
          period={period}
          time={time}
          isMarked={isMarked}
          onEditPeriod={(opener) => {
            open(
              {
                kind: "dates",
                entry: period
                  ? { period, dates: period }
                  : { dates: { start: day } },
              },
              opener,
            );
          }}
          onEditMark={(opener) => {
            if (time)
              open({ kind: isMarked ? "remove-mark" : "mark", time }, opener);
          }}
        />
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
          >
            <Encounters
              account={account}
              day={day}
              focusAfterForm={done}
              onOpen={() => {
                setAnnounced(undefined);
              }}
              onFinished={(outcome) => {
                autosave.endUndo();
                setOpening(opening + 1);
                setAnnounced({ outcome, opening: opening + 1 });
              }}
            />
          </DayLogging>
        )}
        {seen === "storage-failed" && (
          <FailureMessage failure="storage-failed" />
        )}
      </div>
      {log && (
        <MessageBand message={log} lastUsed={lastUsed}>
          <NotSavedAlert
            log={log}
            onRetry={() => {
              done.current?.focus();
              setAnnounced(undefined);
              autosave.retry();
            }}
          />
          <MessagePresence>
            {log.change && changeText && (
              <BandToast
                key={log.change.undo.changeRevision}
                title={changeText}
                action="Undo"
                onAction={undo}
              />
            )}
          </MessagePresence>
          <MessagePresence>
            {log.undoProblem === "changed" && (
              <BandAlert
                title="Not undone"
                detail="This day changed in another tab."
              >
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
              </BandAlert>
            )}
          </MessagePresence>
          <MessagePresence>
            {log.undoProblem === "storage-failed" && (
              <BandAlert title="Not undone">
                <Button
                  size="compact"
                  className="px-5 font-black shadow-none"
                  onClick={undo}
                >
                  Retry
                </Button>
              </BandAlert>
            )}
          </MessagePresence>
        </MessageBand>
      )}
      <Drawer
        open={isOpen}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
      >
        <DrawerContent
          popupRef={popup}
          className={cn(
            "px-6",
            asksAboutHistory(sheet)
              ? questionSheetClassName
              : sheet.kind !== "dates"
                ? "gap-5 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
                : "gap-3.5 pt-3.5 pb-[max(0.625rem,var(--inset-bottom))] short:gap-3 short:pt-3 short:[&>:last-child]:gap-1",
          )}
          finalFocus={() =>
            returnTo.current?.isConnected ? returnTo.current : done.current
          }
        >
          {sheet.kind === "split" ? (
            <SplitQuestion
              key={opening}
              account={account}
              isSavingRef={isSavingRef}
              entry={sheet.entry}
              split={sheet.split}
              onCancel={close}
              onOverlap={(recorded) => {
                show({ kind: "overlap", entry: sheet.entry, recorded });
              }}
              onSplit={(split) => {
                show({ ...sheet, split });
              }}
              onSaved={() => {
                finish("Saved");
              }}
            />
          ) : sheet.kind === "mark" ? (
            <MarkHistory
              key={opening}
              account={account}
              isSavingRef={isSavingRef}
              time={sheet.time}
              onCancel={close}
              onSaved={() => {
                finish("Saved");
              }}
            />
          ) : sheet.kind === "remove-mark" ? (
            <RemoveHistoryMark
              key={opening}
              account={account}
              isSavingRef={isSavingRef}
              time={sheet.time}
              onCancel={close}
              onSaved={() => {
                finish("Saved");
              }}
            />
          ) : (
            <>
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
                      if (!isSavingRef.current)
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
                  isSavingRef={isSavingRef}
                  period={sheet.period}
                  onCancel={close}
                  onDeleted={() => {
                    finish("Period deleted");
                  }}
                />
              ) : sheet.kind === "overlap" ? (
                <OverlapQuestion
                  entered={sheet.entry.dates}
                  enteredName={
                    sheet.entry.period ? "Changed dates" : "New entry"
                  }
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
                  isSavingRef={isSavingRef}
                  entry={sheet.entry}
                  usualDays={usualDays}
                  opensOn="end"
                  onCancel={close}
                  onOverlap={(entered, recorded) => {
                    show({ kind: "overlap", entry: entered, recorded });
                  }}
                  onSplit={(dates, split) => {
                    show({
                      kind: "split",
                      entry: { ...sheet.entry, dates },
                      split,
                    });
                  }}
                  onSaved={() => {
                    finish("Saved");
                  }}
                />
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

type HistorySheet = Extract<
  PeriodSheet,
  { kind: "split" | "mark" | "remove-mark" }
>;

const asksAboutHistory = (sheet: PeriodSheet): sheet is HistorySheet =>
  sheet.kind === "split" ||
  sheet.kind === "mark" ||
  sheet.kind === "remove-mark";

function titleOf(sheet: Exclude<PeriodSheet, HistorySheet>) {
  switch (sheet.kind) {
    case "dates":
      return sheet.entry.period ? "Edit period" : "Record period";
    case "delete":
      return "Delete this period?";
    case "overlap":
      return "These dates overlap";
  }
}
