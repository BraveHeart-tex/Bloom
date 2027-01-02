import {
  addDays,
  calendarMonth,
  endBeforePossibleSpotting,
} from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { IntimacyIcon, LoggedIcon, EggIcon, SpottingIcon } from "#ui/icons";
import type {
  AccountSession,
  Forecast,
  LoggedDay,
  PeriodHistory,
} from "../local";
import { Fading, FollowingHeight, inStep } from "../motion/in-place.tsx";
import { motionValues } from "../motion/motion-values.ts";
import { FailureMessage } from "./access-screens.tsx";
import { monthDay, useToday } from "./dates.ts";
import {
  type CycleEstimate,
  DayCard,
  DayCardPlaceholder,
  type HeadsUp,
} from "./day-card.tsx";
import { DayDetailDrawer } from "./day-detail.tsx";
import { EmptyMonth, isMonthEmpty } from "./empty-month.tsx";
import { gapOutline } from "./gap-swatch.tsx";
import { historyTimeOf, isMarkedIncomplete } from "./history-time.ts";
import type { SecondaryForecast } from "./estimate-copy.ts";
import type { History } from "./history.ts";
import {
  aheadStrip,
  calendarMarks,
  expectedStrip,
  fertileBand,
  lateStrip,
  MarksLink,
  OvulationEgg,
  recordedStrip,
} from "./marks-link.tsx";
import {
  dayText,
  isInPeriod,
  MonthName,
  MonthTurns,
  recordedDays,
  runOf,
  WeekdayLetters,
  WeekRun,
} from "./month.tsx";

export function Calendar({
  account,
  history,
}: {
  readonly account: AccountSession;
  readonly history: History;
}) {
  const today = useToday(account);
  switch (history.periods.kind) {
    case "loading":
      return <CalendarPending today={today} />;
    case "fenced":
      return null;
    case "storage-failed":
      return <FailureMessage failure="storage-failed" />;
    case "read": {
      const forecast = history.periodsWithEstimate;
      return (
        <PeriodCalendar
          key={account.accountId}
          account={account}
          today={today}
          periods={history.periods.value.periods}
          gaps={history.periods.value.gaps}
          expectedPeriod={
            forecast.kind === "read" ? forecast.value.expectedPeriod : undefined
          }
          estimates={
            forecast.kind === "read" ? forecast.value.secondary : undefined
          }
          logged={history.logged}
          encounters={history.encounters}
          sexualActivity={history.sexualActivity}
          observation={history.observation}
          isLoading={history.isCalendarLoading}
          shown={history.shown}
          selected={history.selected}
          onPlace={history.setPlace}
        />
      );
    }
  }
}

interface PeriodCalendarProps {
  readonly today: CalendarDate;
  readonly periods: PeriodHistory["periods"];
  readonly gaps: PeriodHistory["gaps"];
}

function PeriodCalendar({
  account,
  today,
  periods,
  gaps,
  expectedPeriod,
  estimates,
  logged,
  encounters,
  sexualActivity,
  observation,
  isLoading,
  shown,
  selected,
  onPlace,
}: PeriodCalendarProps & {
  readonly account: AccountSession;
  readonly expectedPeriod: Forecast["expectedPeriod"] | undefined;
  readonly estimates: SecondaryForecast | undefined;
  readonly logged: History["logged"];
  readonly encounters: History["encounters"];
  readonly sexualActivity: History["sexualActivity"];
  readonly observation: History["observation"];
  readonly isLoading: boolean;
  readonly shown: CalendarDate;
  readonly selected: CalendarDate | undefined;
  readonly onPlace: History["setPlace"];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [{ day, opening }, setOpened] = useState({ day: today, opening: 0 });
  const returnTo = useRef<HTMLButtonElement>(null);
  const firstDay = useRef<HTMLButtonElement>(null);
  const selectedDay = useRef<HTMLButtonElement>(null);
  const monthReads = [logged, encounters, sexualActivity];
  const reads = [...monthReads, observation];
  if (reads.some(({ kind }) => kind === "fenced")) return null;
  if (reads.some(({ kind }) => kind === "storage-failed"))
    return <FailureMessage failure="storage-failed" />;
  if (isLoading) return <CalendarPending today={today} />;
  const ovulation = estimates?.estimatedOvulationDate;
  const fertile = estimates?.fertileWindowEstimate;
  const next =
    expectedPeriod?.kind === "available" &&
    expectedPeriod.estimate.start >= today
      ? expectedPeriod.estimate
      : undefined;
  const isRecordedDay = (date: CalendarDate) =>
    periods.some((period) => isInPeriod(date, period));
  const late =
    expectedPeriod?.kind === "available" &&
    expectedPeriod.estimate.daysLate !== undefined
      ? expectedPeriod.estimate.start
      : undefined;
  const lateDay = late && !isRecordedDay(late) ? late : undefined;
  const expectedPeriods = next ? [next, ...next.later] : [];
  const expectedOn = (date: CalendarDate) =>
    isRecordedDay(date)
      ? undefined
      : expectedPeriods.find((period) => isInPeriod(date, period));
  const ovulationDays =
    ovulation?.kind === "available"
      ? ovulation.estimate.filter((date) => date >= today)
      : [];
  const fertileWindows =
    fertile?.kind === "available"
      ? fertile.estimate.filter(({ last }) => last >= today)
      : [];
  const fertileOn = (date: CalendarDate) =>
    isRecordedDay(date) || expectedOn(date)
      ? undefined
      : fertileWindows.find(({ first, last }) => first <= date && date <= last);
  const cycleEstimateOn = (date: CalendarDate): CycleEstimate | undefined => {
    if (ovulationDays.includes(date)) return "ovulation";
    return fertileOn(date) && "fertile";
  };
  const headsUpOn = (date: CalendarDate): HeadsUp | undefined => {
    if (
      date < today ||
      isRecordedDay(date) ||
      logged.kind !== "read" ||
      logged.value.days.some(
        (day) => day.date === date && day.hasSpottingAnswer,
      )
    )
      return undefined;
    if (next && (date === next.start || date === addDays(next.start, -1)))
      return {
        reason: expectedOn(date)
          ? undefined
          : `Your period is expected ${monthDay(next.start, "short")}.`,
      };
    const end = endBeforePossibleSpotting(date, periods);
    return (
      end && {
        reason: expectedOn(date)
          ? undefined
          : `Your period ended ${monthDay(end, "short")}.`,
      }
    );
  };
  const recorded = {
    today,
    shown,
    periods,
    gaps,
    logged: logged.kind === "read" ? logged.value.days : [],
    encounterDates: encounters.kind === "read" ? encounters.value.dates : [],
    expectedPeriods,
    expectedOn,
    lateDay,
    ovulationDays,
    fertileWindows,
    fertileOn,
    cycleEstimateOn,
    headsUpOn,
  };
  const isDayRead =
    monthReads.every(({ kind }) => kind === "read") &&
    (observation.kind === "read" ||
      !recorded.logged.some(({ date }) => date === selected));
  const marks = marksIn(recorded).filter(({ marks }) => marks.length > 0);
  const aboveLink = [
    selected && "card",
    isMonthEmpty({ shown, today, periods, gaps }) && "line",
  ].filter(Boolean);
  const open = (date: CalendarDate, opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setOpened({ day: date, opening: opening + 1 });
    setIsOpen(true);
  };
  return (
    <>
      <CalendarMonth
        shown={shown}
        onTurn={(month) => {
          onPlace({ shown: month });
        }}
        belowDays={
          <div className="relative flex flex-col items-start gap-4 self-stretch">
            <AnimatePresence initial={false}>
              {selected && (
                <Fading
                  key="card"
                  leavingSpeed="fade-out"
                  className="self-stretch"
                >
                  <div
                    className={cn(
                      "-mx-2.5 rounded-2xl bg-card text-card-foreground shadow-card",
                      !isDayRead && "history-placeholder",
                    )}
                  >
                    <FollowingHeight>
                      <AnimatePresence initial={false}>
                        <Fading key={selected}>
                          {isDayRead ? (
                            <DayCard
                              day={selected}
                              today={today}
                              period={periods.find((period) =>
                                isInPeriod(selected, period),
                              )}
                              isIncomplete={incompleteDays(
                                [selected],
                                recorded,
                              ).includes(true)}
                              observation={
                                observation.kind === "read"
                                  ? observation.value.observation
                                  : undefined
                              }
                              hasEncounter={recorded.encounterDates.includes(
                                selected,
                              )}
                              cycleEstimate={cycleEstimateOn(selected)}
                              expected={expectedOn(selected)}
                              isLate={selected === lateDay}
                              headsUp={headsUpOn(selected)}
                              onOpen={(opener) => {
                                open(selected, opener);
                              }}
                            />
                          ) : (
                            <div aria-hidden="true" className="h-34" />
                          )}
                        </Fading>
                      </AnimatePresence>
                    </FollowingHeight>
                  </div>
                </Fading>
              )}
            </AnimatePresence>
            <EmptyMonth
              account={account}
              shown={shown}
              today={today}
              periods={periods}
              gaps={gaps}
              firstDay={firstDay}
            />
            <AnimatePresence initial={false}>
              {marks.length > 0 && (
                <Fading
                  key={aboveLink.join()}
                  leavingSpeed="fade-out"
                  className="flex justify-center self-stretch"
                >
                  <MarksLink shown={shown} groups={marks} />
                </Fading>
              )}
            </AnimatePresence>
          </div>
        }
      >
        <SlidingMonth shown={shown}>
          <MonthDays
            {...recorded}
            firstDay={firstDay}
            selected={selected}
            selectedDay={selectedDay}
            onPress={(date, button) => {
              if (date === selected) open(date, button);
              else onPlace({ shown, chosen: { day: date, on: today } });
            }}
          />
        </SlidingMonth>
      </CalendarMonth>
      <DayDetailDrawer
        isOpen={isOpen}
        opening={opening}
        onClose={() => {
          setIsOpen(false);
        }}
        finalFocus={() =>
          returnTo.current?.isConnected ? returnTo.current : selectedDay.current
        }
        account={account}
        periods={periods}
        gaps={gaps}
        day={day}
      />
    </>
  );
}

function CalendarMonth({
  shown,
  onTurn,
  belowDays,
  children,
}: {
  readonly shown: CalendarDate;
  readonly onTurn?: (shown: CalendarDate) => void;
  readonly belowDays?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1
          id="calendar-month"
          className="flex-auto narrow:text-4xl"
          aria-live="polite"
          aria-atomic="true"
        >
          <MonthName shown={shown} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          {onTurn ? (
            <MonthTurns
              shown={shown}
              onTurn={onTurn}
              className="bg-card text-card-foreground shadow-control"
            />
          ) : (
            <div aria-hidden="true" className="flex gap-2.5">
              {[0, 1].map((turn) => (
                <div
                  key={turn}
                  className="size-11 rounded-full bg-card shadow-control"
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 text-card-foreground shadow-card has-[[inert]]:overflow-clip">
        <WeekdayLetters />
        <FollowingHeight speed="medium" contentClassName="pb-2">
          {children}
        </FollowingHeight>
      </div>
      {belowDays}
    </>
  );
}

const monthOf = (date: CalendarDate) => date.slice(0, 7);

const besideCard = (side: number) => ({
  x: `${String(side * 106)}%`,
  opacity: 0,
});

const slide = {
  arriving: besideCard,
  shown: { x: 0, opacity: 1 },
  leaving: (side: number) => besideCard(-side),
};

function SlidingMonth({
  shown,
  children,
}: {
  readonly shown: CalendarDate;
  readonly children: ReactNode;
}) {
  const month = monthOf(shown);
  const [turned, setTurned] = useState({ month, side: 1 });
  if (turned.month !== month)
    setTurned({ month, side: month > turned.month ? 1 : -1 });
  return (
    <AnimatePresence initial={false} custom={turned.side}>
      <SlidingDays key={month} side={turned.side}>
        {children}
      </SlidingDays>
    </AnimatePresence>
  );
}

function SlidingDays({
  side,
  children,
}: {
  readonly side: number;
  readonly children: ReactNode;
}) {
  const isPresent = useIsPresent();
  return (
    <motion.div
      {...inStep}
      inert={!isPresent}
      aria-hidden={!isPresent || undefined}
      className={cn(
        "relative isolate",
        !isPresent && "absolute inset-x-0 top-0",
      )}
      custom={side}
      variants={slide}
      initial="arriving"
      animate="shown"
      exit="leaving"
      transition={motionValues.springs.medium}
    >
      {children}
    </motion.div>
  );
}

function CalendarPending({ today }: { readonly today: CalendarDate }) {
  const { days, blanks } = calendarMonth(today);
  return (
    <CalendarMonth shown={today} belowDays={<DayCardPlaceholder />}>
      <div aria-hidden="true" className="grid grid-cols-7 gap-y-3.5 pb-2">
        {days.map((date, index) => (
          <div
            key={date}
            className="flex h-12 justify-center pt-0.5"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <HistoryPlaceholder className="size-7" />
          </div>
        ))}
      </div>
    </CalendarMonth>
  );
}

type FertileWindow = Extract<
  Forecast["fertileWindowEstimate"],
  { kind: "available" }
>["estimate"][number];

interface RecordedMonth extends PeriodCalendarProps {
  readonly shown: CalendarDate;
  readonly logged: readonly LoggedDay[];
  readonly encounterDates: readonly CalendarDate[];
  readonly expectedPeriods: readonly Required<Period>[];
  readonly expectedOn: (date: CalendarDate) => Required<Period> | undefined;
  readonly lateDay: CalendarDate | undefined;
  readonly ovulationDays: readonly CalendarDate[];
  readonly fertileWindows: readonly FertileWindow[];
  readonly fertileOn: (date: CalendarDate) => FertileWindow | undefined;
  readonly cycleEstimateOn: (date: CalendarDate) => CycleEstimate | undefined;
  readonly headsUpOn: (date: CalendarDate) => HeadsUp | undefined;
}

const incompleteDays = (
  days: readonly CalendarDate[],
  { today, periods, gaps }: PeriodCalendarProps,
) =>
  days.map(
    (date) =>
      date <= today && isMarkedIncomplete(historyTimeOf(date, periods), gaps),
  );

function marksIn(month: RecordedMonth) {
  const { today, shown, periods, logged, encounterDates } = month;
  const { expectedOn, lateDay, ovulationDays, fertileOn } = month;
  const { days } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  const marks = calendarMarks;
  return [
    {
      title: "Recorded",
      marks: [
        days.some((date, index) => recorded[index] && date <= today) &&
          marks.period,
        days.some((date, index) => recorded[index] && date > today) &&
          marks.ahead,
        logged.some(({ hasSpotting }) => hasSpotting) && marks.spotting,
        logged.some(({ hasSpotting, hasOther }) => hasOther && !hasSpotting) &&
          marks.logged,
        encounterDates.length > 0 && marks.intimacy,
        incompleteDays(days, month).includes(true) && marks.incomplete,
      ].filter((mark) => mark !== false),
    },
    {
      title: "Estimated",
      marks: [
        days.some(expectedOn) && marks.expected,
        days.some((date) => date === lateDay) && marks.late,
        days.some((date) => ovulationDays.includes(date)) && marks.ovulation,
        days.some(fertileOn) && marks.fertile,
      ].filter((mark) => mark !== false),
    },
  ];
}

const withNeighbours = (
  days: readonly CalendarDate[],
  recorded: readonly boolean[],
  periods: PeriodHistory["periods"],
) => {
  const first = days[0];
  const last = days.at(-1);
  return [
    periods.some(
      (period) => first && period.start < first && isInPeriod(first, period),
    ),
    ...recorded,
    periods.some(
      (period) =>
        last && (period.end ?? period.start) > last && isInPeriod(last, period),
    ),
  ];
};

function MonthDays({
  firstDay,
  selected,
  selectedDay,
  shown,
  today,
  periods,
  gaps,
  logged,
  encounterDates,
  expectedPeriods,
  expectedOn,
  lateDay,
  ovulationDays,
  fertileWindows,
  fertileOn,
  cycleEstimateOn,
  headsUpOn,
  onPress,
}: RecordedMonth & {
  readonly firstDay: RefObject<HTMLButtonElement | null>;
  readonly selected: CalendarDate | undefined;
  readonly selectedDay: RefObject<HTMLButtonElement | null>;
  readonly onPress: (date: CalendarDate, button: HTMLButtonElement) => void;
}) {
  const isPresent = useIsPresent();
  const { days, blanks } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  const passed = days.map(
    (date, index) => recorded[index] === true && date <= today,
  );
  const ahead = days.map(
    (date, index) => recorded[index] === true && date > today,
  );
  const joined = withNeighbours(days, recorded, periods);
  const incomplete = incompleteDays(days, { today, periods, gaps });
  const expectedStrips = expectedPeriods.map((period) => ({
    start: period.start,
    ...runOf(days, (date) => expectedOn(date) === period),
  }));
  const lateRun = days.map((date) => date === lateDay);
  const fertileBands = fertileWindows.map((window) => ({
    start: window.first,
    ...runOf(days, (date) => fertileOn(date) === window),
  }));
  const isEggBehindOn = (date: CalendarDate) =>
    ovulationDays.includes(date) &&
    !periods.some((period) => isInPeriod(date, period)) &&
    !expectedOn(date);
  const weightOf = (date: CalendarDate, index: number) =>
    cn(
      date > today && "font-semibold",
      (expectedOn(date) !== undefined || isEggBehindOn(date)) &&
        "font-extrabold",
      (passed[index] === true || date === today || date === selected) &&
        "font-black",
      date === lateDay && "line-through",
    );
  const chosen = days.findIndex((date) => date === selected);
  const hasMark =
    selected !== undefined &&
    (recorded[chosen] === true ||
      incomplete[chosen] === true ||
      expectedOn(selected) !== undefined ||
      fertileOn(selected) !== undefined ||
      isEggBehindOn(selected) ||
      selected === lateDay);
  return (
    <>
      <ol
        className="grid grid-cols-7 gap-y-3.5 pb-2"
        aria-labelledby="calendar-month"
      >
        {days.map((date, index) => {
          const column = (blanks + index) % 7;
          const isToday = date === today;
          const isSelected = date === selected;
          const isRecorded = recorded[index] === true;
          const isAhead = ahead[index] === true;
          const isIncomplete = incomplete[index] === true;
          const { hasSpotting = false, hasOther = false } =
            logged.find((day) => day.date === date) ?? {};
          const isSpottingPossible = headsUpOn(date) !== undefined;
          const isExpectedDay = expectedOn(date) !== undefined;
          const isLate = date === lateDay;
          const hasEncounter = encounterDates.includes(date);
          const cycleEstimate = cycleEstimateOn(date);
          const isOvulation = ovulationDays.includes(date);
          const isEggBehind = isEggBehindOn(date);
          return (
            <li
              key={date}
              className="relative"
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            >
              <WeekRun
                days={incomplete}
                index={index}
                column={column}
                className={gapOutline}
              />
              {fertileBands.map(({ start, marked, joined }) => (
                <WeekRun
                  key={start}
                  days={marked}
                  joined={joined}
                  index={index}
                  column={column}
                  strip="fertile"
                  className={fertileBand}
                />
              ))}
              <WeekRun
                days={passed}
                joined={joined}
                index={index}
                column={column}
                strip="recorded"
                className={recordedStrip}
              />
              <WeekRun
                days={ahead}
                joined={joined}
                index={index}
                column={column}
                strip="ahead"
                className={aheadStrip}
              />
              {expectedStrips.map(({ start, marked, joined }) => (
                <WeekRun
                  key={start}
                  days={marked}
                  joined={joined}
                  index={index}
                  column={column}
                  strip="expected"
                  className={expectedStrip}
                />
              ))}
              <WeekRun
                days={lateRun}
                index={index}
                column={column}
                strip="late"
                className={lateStrip}
              />
              {isEggBehind && (
                <OvulationEgg className="pointer-events-none absolute top-0.75 left-1/2 h-6.5 w-9.5 -translate-x-1/2" />
              )}
              <button
                ref={(button) => {
                  if (!button || !isPresent) return;
                  if (index === 0) firstDay.current = button;
                  if (isSelected) selectedDay.current = button;
                }}
                type="button"
                aria-pressed={isSelected}
                className={cn(
                  "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                  isExpectedDay && "text-accent-foreground",
                  isEggBehind && "text-lilac-foreground",
                  isLate && "text-past-estimate",
                  weightOf(date, index),
                )}
                onClick={({ currentTarget }) => {
                  onPress(date, currentTarget);
                }}
              >
                {isToday && !isSelected && (
                  <span className="absolute top-6.25 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full bg-foreground" />
                )}
                <span
                  aria-hidden="true"
                  className="relative flex h-8 items-center"
                >
                  {index + 1}
                </span>
                <span className="sr-only">
                  {dayText(date, isToday, isRecorded)}
                  {isAhead && ", ahead"}
                  {isExpectedDay && ", expected period"}
                  {cycleEstimate === "ovulation" && ", estimated ovulation"}
                  {isLate && ", late period, expected this day"}
                  {cycleEstimate === "fertile" && ", estimated fertile window"}
                  {isIncomplete && ", incomplete history"}
                  {hasSpotting && ", spotting"}
                  {isSpottingPossible && ", spotting possible"}
                  {hasOther && ", logged"}
                  {hasEncounter && ", intimacy"}
                </span>
                <span
                  aria-hidden="true"
                  className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75"
                >
                  {isOvulation && !isEggBehind && (
                    <span data-egg="below" className="flex">
                      <EggIcon />
                    </span>
                  )}
                  {hasSpotting ? <SpottingIcon /> : hasOther && <LoggedIcon />}
                  {hasEncounter && <IntimacyIcon />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {chosen >= 0 && (
        <DayMarker
          place={blanks + chosen}
          radius={hasMark ? 0.8125 : 1}
          blanks={blanks}
          weights={days.map(weightOf)}
        />
      )}
    </>
  );
}

function DayMarker({
  place,
  radius,
  blanks,
  weights,
}: {
  readonly place: number;
  readonly radius: number;
  readonly blanks: number;
  readonly weights: readonly string[];
}) {
  return (
    <motion.div
      aria-hidden="true"
      data-marker=""
      className="pointer-events-none absolute inset-0 z-20 grid grid-cols-7 content-start gap-y-3.5 bg-foreground text-lg font-extrabold text-primary-foreground [clip-path:circle(calc(var(--marker-radius)*1rem)_at_calc(var(--marker-x)*1%)_calc(var(--marker-y)*1rem))]"
      initial={false}
      animate={{
        "--marker-x": (((place % 7) + 0.5) / 7) * 100,
        "--marker-y": Math.floor(place / 7) * 3.875 + 1,
        "--marker-radius": radius,
      }}
      transition={motionValues.springs.small}
    >
      {weights.map((weight, index) => (
        <span
          key={index}
          className={cn("flex h-12 justify-center", weight)}
          style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
        >
          <span className="flex h-8 items-center">{index + 1}</span>
        </span>
      ))}
    </motion.div>
  );
}
