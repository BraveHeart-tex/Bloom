import { webRoutes } from "@bloom/contracts/web-routes";
import { addDays, periodDuration } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { Button } from "#ui/button";
import { Companion, type CompanionPose } from "#ui/companion";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { MediumFlowIcon, HappyIcon, PlusIcon, SymptomsIcon } from "#ui/icons";
import type { AccountSession, Forecast, PeriodHistory } from "../local";
import { useUpdateHold } from "../pwa/use-update-hold.ts";
import { FailureMessage } from "./access-screens.tsx";
import { linkClassName } from "./class-names.ts";
import { dateRange, daysText, monthDay, useToday } from "./dates.ts";
import { DayDetailDrawer } from "./day-detail.tsx";
import type { LoggingField } from "./day-logging.tsx";
import { noEstimateReason, type SecondaryForecast } from "./estimate-copy.ts";
import { ExpectedPeriod } from "./expected-period.tsx";
import { FloatingAlert } from "./floating-alert.tsx";
import { MessagePresence } from "./moving-message.tsx";
import type { History } from "./history.ts";
import { MoreEstimates } from "./more-estimates.tsx";
import { Onboarding } from "./onboarding.tsx";
import { PeriodDateForm, type RecordedPeriod } from "./period-date-form.tsx";
import type { Split } from "./period-saving.tsx";
import { RecordPeriodForm } from "./record-period-form.tsx";
import { questionSheetClassName, SplitQuestion } from "./split-question.tsx";
import { useUsualDays } from "./use-projection.ts";

export function Today({
  account,
  history,
}: {
  readonly account: AccountSession;
  readonly history: Pick<History, "periodsWithEstimate" | "readForecastAgain">;
}) {
  switch (history.periodsWithEstimate.kind) {
    case "loading":
      return <TodayPending />;
    case "fenced":
      return null;
    case "storage-failed":
      return <FailureMessage failure="storage-failed" />;
    case "read":
      return (
        <PeriodToday
          account={account}
          periods={history.periodsWithEstimate.value.periods}
          gaps={history.periodsWithEstimate.value.gaps}
          expectedPeriod={history.periodsWithEstimate.value.expectedPeriod}
          notYetOn={history.periodsWithEstimate.value.notYetOn}
          secondary={history.periodsWithEstimate.value.secondary}
          onAnswered={history.readForecastAgain}
        />
      );
  }
}

function TodayPending() {
  return (
    <>
      <h1 className="sr-only">Today</h1>
      <div
        aria-hidden="true"
        className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush pt-[calc(4.5rem+var(--header-gap)+min(0.25rem,var(--inset-top)))] pb-[calc(3.375rem+min(0.5rem,var(--inset-top)))]"
      >
        <div className="absolute -top-[calc(9rem-min(3.375rem,var(--inset-top)))] -left-15 size-65 rounded-full bg-card/40" />
        <HistoryPlaceholder className="relative size-[calc(6.75rem+min(1.25rem,var(--inset-top)))] bg-card/75" />
        <HistoryPlaceholder className="mt-[calc(0.875rem+min(0.25rem,var(--inset-top)))] h-4.25 w-32.5 bg-card/75" />
        <HistoryPlaceholder className="mt-2 h-9 w-67.5 max-w-full bg-card/75" />
        <HistoryPlaceholder className="mt-4.25 h-4 w-20 bg-card/75" />
      </div>
      <HistoryPlaceholder className="mt-[calc(0.125rem+min(0.375rem,var(--inset-top)))] h-14 self-stretch" />
      <section
        className="mt-3.5 flex flex-col gap-4 self-stretch"
        aria-labelledby="pending-log-today"
      >
        <h2 id="pending-log-today" className="text-xl font-black">
          Log today
        </h2>
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1fr)_minmax(max-content,1fr)_minmax(0,1fr)] gap-2.5"
        >
          {[0, 1, 2].map((tile) => (
            <div
              key={tile}
              className="flex h-24 flex-col items-center gap-2.25 rounded-xl bg-card pt-3.25 shadow-card"
            >
              <HistoryPlaceholder className="size-12 rounded-md" />
              <HistoryPlaceholder className="h-3 w-11.25" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const daysShownAsUnfinished = 14;

function PeriodToday({
  account,
  periods,
  gaps,
  expectedPeriod,
  notYetOn,
  secondary,
  onAnswered,
}: {
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
  readonly gaps: PeriodHistory["gaps"];
  readonly expectedPeriod: Forecast["expectedPeriod"] | undefined;
  readonly notYetOn: Forecast["notYetOn"];
  readonly secondary: SecondaryForecast | undefined;
  readonly onAnswered: () => void;
}) {
  const today = useToday(account);
  const primary = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  const [{ ending, splitting, opening }, setAsked] = useState<{
    readonly ending?: RecordedPeriod | undefined;
    readonly splitting?: { readonly dates: Period; readonly split: Split };
    readonly opening: number;
  }>({ opening: 0 });
  const [isSaved, setIsSaved] = useState(false);
  const usualDays = useUsualDays(account);
  const ask = (opener: HTMLButtonElement, ending?: RecordedPeriod) => {
    returnTo.current = opener;
    setIsSaved(false);
    setAsked({ ending, opening: opening + 1 });
    setIsOpen(true);
  };
  const askAboutSplit = (dates: Period, split: Split) => {
    flushSync(() => {
      setAsked({ splitting: { dates, split }, opening: opening + 1 });
    });
    popup.current?.focus();
  };
  const isSavingRef = useRef(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
  };
  const finish = () => {
    returnTo.current = primary.current;
    close();
    setIsSaved(true);
  };
  const latest = periods.at(-1);
  const isEndUnknown = latest !== undefined && latest.end === undefined;
  const isAhead = latest?.end !== undefined && latest.end >= today;
  const isRecent =
    isEndUnknown && today < addDays(latest.start, daysShownAsUnfinished);
  const shown = latest && !isAhead && !isRecent ? expectedPeriod : undefined;
  const unavailable = shown?.kind === "unavailable" ? shown.reason : undefined;
  const available = shown?.kind === "available" ? shown : undefined;
  const isLate = available !== undefined && today > available.estimate.start;
  const isAsking = isLate && notYetOn !== today;
  const isWholeCycleLate =
    available !== undefined &&
    today >= addDays(available.estimate.start, available.basis.cycleLength);
  const [answerFailedOn, setAnswerFailedOn] = useState<CalendarDate>();
  const isAnswerNotSaved = isAsking && answerFailedOn === today;
  useUpdateHold(isAnswerNotSaved);
  const answerNotYet = async () => {
    setAnswerFailedOn(undefined);
    const { kind } = await account.answerNotYet();
    if (kind !== "committed") {
      setAnswerFailedOn(today);
      return;
    }
    primary.current?.focus();
    onAnswered();
  };
  const noEstimate =
    latest && unavailable && noEstimateReason(unavailable, latest);
  const calendarLink = !latest
    ? "Add earlier periods in Calendar"
    : noEstimate && unavailable === "incomplete-history"
      ? "Review history in Calendar"
      : isWholeCycleLate
        ? "Forgot to log one? Add it in Calendar"
        : undefined;
  const isEndPrimary = isEndUnknown && !available && !noEstimate;
  const addLastDay = isEndUnknown && (
    <Button
      variant={isEndPrimary ? "default" : "ghost"}
      className={cn("w-full", !isEndPrimary && "min-h-12")}
      onClick={({ currentTarget }) => {
        ask(currentTarget, latest);
      }}
    >
      <PlusIcon />
      Add last day
    </Button>
  );
  return (
    <>
      {!latest ? (
        <MessageArea
          pose="waving"
          title="Hi, I’m Bloom"
          text="Record a period and I’ll show when your next one may start."
        />
      ) : noEstimate ? (
        <MessageArea
          pose="searching"
          title="No estimate right now"
          text={noEstimate}
        />
      ) : available ? (
        <FocalArea
          pose={isLate ? "hugging" : "waving"}
          className="pb-6"
          companionClassName="size-37.5"
        >
          <ExpectedPeriod today={today} expectedPeriod={available} />
        </FocalArea>
      ) : (
        <LatestPeriod period={latest} isAhead={isAhead} />
      )}
      <section
        aria-labelledby={isAsking ? "check-in" : undefined}
        className={cn(
          "flex flex-col items-center self-stretch",
          !available && "mt-[min(0.5rem,var(--inset-top))]",
          available ? "gap-2.5" : calendarLink ? "gap-3.5" : "gap-2",
        )}
      >
        {isAsking && (
          <h2 id="check-in" className="mb-0.5 self-start text-2xl font-black">
            Has your period started?
          </h2>
        )}
        {isEndPrimary && addLastDay}
        <Button
          ref={primary}
          variant={isEndPrimary ? "ghost" : "default"}
          className={cn("w-full", isEndPrimary && "min-h-12")}
          onClick={({ currentTarget }) => {
            ask(currentTarget, isAhead ? latest : undefined);
          }}
        >
          {!isAhead && <PlusIcon />}
          {isAhead
            ? "Change last day"
            : isEndPrimary
              ? "Record a new period"
              : available
                ? "Log period"
                : "Record period"}
        </Button>
        {isAsking && (
          <>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                void answerNotYet();
              }}
            >
              Not yet
            </Button>
            <p className="text-center text-sm font-bold text-muted-foreground">
              Not yet keeps your history as it is.
            </p>
          </>
        )}
        {!isEndPrimary && addLastDay}
        {calendarLink && (
          <Link
            className={`${linkClassName} underline`}
            to={webRoutes.calendar}
          >
            {calendarLink}
          </Link>
        )}
      </section>
      <TodayLogging
        account={account}
        periods={periods}
        gaps={gaps}
        fallbackFocus={primary}
        className={available ? undefined : "mt-4"}
      />
      {available && !isLate && secondary && (
        <MoreEstimates
          forecast={secondary}
          cycleLength={available.basis.cycleLength}
          today={today}
        />
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {isSaved && "Saved"}
      </p>
      <MessagePresence>
        {isAnswerNotSaved && (
          <FloatingAlert className="bottom-[calc(var(--tab-bar-gap)+4.75rem)] -mx-2 mt-auto -mb-3 self-stretch">
            <div className="min-w-0 flex-1 leading-[1.3]">
              <p className="font-extrabold">Your answer wasn’t saved</p>
              <p className="text-sm font-semibold text-muted-foreground">
                Try again to hide the question for today.
              </p>
            </div>
            <Button
              size="compact"
              className="px-5 font-black shadow-none"
              onClick={() => {
                primary.current?.focus();
                void answerNotYet();
              }}
            >
              Retry
            </Button>
          </FloatingAlert>
        )}
      </MessagePresence>
      <Onboarding account={account} finalFocus={primary} />
      <Drawer
        open={isOpen}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
      >
        <DrawerContent
          popupRef={popup}
          className={
            splitting
              ? questionSheetClassName
              : "gap-4.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]"
          }
          finalFocus={() =>
            returnTo.current?.isConnected ? returnTo.current : primary.current
          }
        >
          {splitting ? (
            <SplitQuestion
              key={opening}
              account={account}
              isSavingRef={isSavingRef}
              entry={{ dates: splitting.dates }}
              split={splitting.split}
              onCancel={close}
              onSplit={(split) => {
                askAboutSplit(splitting.dates, split);
              }}
              onSaved={finish}
            />
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <DrawerTitle>
                  {!ending
                    ? "Record period"
                    : ending.end
                      ? "Change last day"
                      : "When was the last day?"}
                </DrawerTitle>
                {ending && (
                  <p className="leading-[1.45] text-muted-foreground">
                    Your period started {monthDay(ending.start)}.
                  </p>
                )}
              </div>
              {ending ? (
                <PeriodDateForm
                  key={opening}
                  account={account}
                  isSavingRef={isSavingRef}
                  periods={periods}
                  ending={ending}
                  onCancel={close}
                  onSaved={finish}
                />
              ) : (
                <RecordPeriodForm
                  key={opening}
                  account={account}
                  isSavingRef={isSavingRef}
                  entry={{ dates: { start: today } }}
                  usualDays={usualDays}
                  opensOn="start"
                  onCancel={close}
                  onSplit={askAboutSplit}
                  onSaved={finish}
                />
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}

function MessageArea({
  pose,
  title,
  text,
}: {
  readonly pose: CompanionPose;
  readonly title: string;
  readonly text: string;
}) {
  return (
    <FocalArea
      pose={pose}
      className="gap-4.5 pb-24.5"
      companionClassName="mt-2 size-47.5"
    >
      <h1>{title}</h1>
      <p className="max-w-75 leading-[1.45] text-muted-foreground">{text}</p>
    </FocalArea>
  );
}

function LatestPeriod({
  period,
  isAhead,
}: {
  readonly period: RecordedPeriod;
  readonly isAhead: boolean;
}) {
  const { start, end } = period;
  const days = periodDuration(period);
  return (
    <FocalArea
      pose={end && !isAhead ? "waving" : "hugging"}
      className="gap-[calc(0.25rem+min(0.25rem,var(--inset-top)))] pb-[calc(3.4375rem+min(0.75rem,var(--inset-top)))]"
      companionClassName="size-[calc(8.5rem+min(1.25rem,var(--inset-top)))]"
    >
      <h1 className="leading-[1.05]">
        <span className="mb-1.5 block text-lg font-extrabold tracking-normal text-muted-foreground">
          {isAhead
            ? "Your period"
            : end
              ? "Your last period"
              : "Your period started"}
        </span>{" "}
        <span className="block text-6xl narrow:text-5xl">
          {dateRange(start, end ?? start)}
        </span>
      </h1>
      {!isAhead && (
        <p className="leading-[1.45] text-muted-foreground">
          {days === undefined ? "Last day not recorded yet." : daysText(days)}
        </p>
      )}
    </FocalArea>
  );
}

function FocalArea({
  pose,
  className,
  companionClassName,
  children,
}: {
  readonly pose: CompanionPose;
  readonly className: string;
  readonly companionClassName: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] text-center",
        className,
      )}
    >
      <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
      <Companion pose={pose} className={companionClassName} />
      <div className="relative flex flex-col items-center gap-2.5 self-stretch">
        {children}
      </div>
    </section>
  );
}

const loggingTiles = [
  {
    field: "flow",
    label: "Flow",
    icon: <MediumFlowIcon />,
    color: "bg-secondary text-secondary-foreground",
  },
  {
    field: "symptoms",
    label: "Symptoms",
    icon: <SymptomsIcon />,
    color: "bg-butter text-butter-foreground",
  },
  {
    field: "mood",
    label: "Mood",
    icon: <HappyIcon />,
    color: "bg-mint text-mint-foreground",
  },
] as const;

function TodayLogging({
  account,
  periods,
  gaps,
  fallbackFocus,
  className,
}: {
  readonly className: string | undefined;
  readonly fallbackFocus: RefObject<HTMLButtonElement | null>;
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
  readonly gaps: PeriodHistory["gaps"];
}) {
  const today = useToday(account);
  const popup = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [{ day, field, opening }, setOpened] = useState<{
    day: typeof today;
    field: LoggingField;
    opening: number;
  }>({ day: today, field: "flow", opening: 0 });
  return (
    <>
      {periods.length > 0 && (
        <section
          aria-labelledby="today-logging"
          className={cn("flex flex-col gap-3 self-stretch", className)}
        >
          <h2 id="today-logging" className="text-2xl font-black">
            Log today
          </h2>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(max-content,1fr)_minmax(0,1fr)] gap-2.5">
            {loggingTiles.map(({ field, label, icon, color }) => (
              <Button
                key={field}
                variant="ghost"
                className="h-24 min-w-0 flex-col gap-2 rounded-xl bg-card p-0 text-xs leading-[1.15] font-bold text-card-foreground shadow-card"
                onClick={({ currentTarget }) => {
                  returnTo.current = currentTarget;
                  setOpened({ day: today, field, opening: opening + 1 });
                  setIsOpen(true);
                }}
              >
                <span
                  className={cn(
                    "flex size-12 items-center justify-center rounded-md",
                    color,
                  )}
                >
                  {icon}
                </span>
                <span>{label}</span>
              </Button>
            ))}
          </div>
        </section>
      )}
      <DayDetailDrawer
        isOpen={isOpen}
        opening={opening}
        onClose={() => {
          setIsOpen(false);
        }}
        popupRef={popup}
        initialFocus={() =>
          popup.current?.contains(document.activeElement)
            ? false
            : popup.current
        }
        finalFocus={() =>
          returnTo.current?.isConnected
            ? returnTo.current
            : fallbackFocus.current
        }
        account={account}
        periods={periods}
        gaps={gaps}
        day={day}
        initialField={field}
      />
    </>
  );
}
