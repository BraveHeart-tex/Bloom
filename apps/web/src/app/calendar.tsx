import {
  addDays,
  calendarMonth,
  endBeforePossibleSpotting,
} from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { IntimacyIcon, LoggedIcon, EggIcon, SpottingIcon } from "#ui/icons";
import type {
  AccountSession,
  Forecast,
  LoggedDay,
  PeriodHistory,
} from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { monthDay, useToday } from "./dates.ts";
import {
  type CycleEstimate,
  DayCard,
  DayCardPlaceholder,
  type HeadsUp,
} from "./day-card.tsx";
import { DayDetailDrawer } from "./day-detail.tsx";
import { EmptyMonth } from "./empty-month.tsx";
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
  Disc,
  isInPeriod,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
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
          <>
            {selected &&
              (isDayRead ? (
                <DayCard
                  day={selected}
                  today={today}
                  period={periods.find((period) =>
                    isInPeriod(selected, period),
                  )}
                  isIncomplete={incompleteDays([selected], recorded).includes(
                    true,
                  )}
                  observation={
                    observation.kind === "read"
                      ? observation.value.observation
                      : undefined
                  }
                  hasEncounter={recorded.encounterDates.includes(selected)}
                  cycleEstimate={cycleEstimateOn(selected)}
                  expected={expectedOn(selected)}
                  isLate={selected === lateDay}
                  headsUp={headsUpOn(selected)}
                  onOpen={(opener) => {
                    open(selected, opener);
                  }}
                />
              ) : (
                <DayCardPlaceholder />
              ))}
            <EmptyMonth
              key={shown}
              account={account}
              shown={shown}
              today={today}
              periods={periods}
              gaps={gaps}
              firstDay={firstDay}
            />
            <MarksLink shown={shown} groups={marksIn(recorded)} />
          </>
        }
      >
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
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        {children}
      </div>
      {belowDays}
    </>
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
  const runOf = (isOn: (date: CalendarDate) => boolean) => {
    const marked = days.map(isOn);
    return {
      marked,
      joined: [
        isOn(addDays(days[0] ?? shown, -1)),
        ...marked,
        isOn(addDays(days.at(-1) ?? shown, 1)),
      ],
    };
  };
  const expectedStrips = expectedPeriods.map((period) => ({
    start: period.start,
    ...runOf((date) => expectedOn(date) === period),
  }));
  const lateRun = days.map((date) => date === lateDay);
  const fertileBands = fertileWindows.map((window) => ({
    start: window.first,
    ...runOf((date) => fertileOn(date) === window),
  }));
  return (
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
        const isOnPeriod = passed[index] === true;
        const isIncomplete = incomplete[index] === true;
        const { hasSpotting = false, hasOther = false } =
          logged.find((day) => day.date === date) ?? {};
        const isSpottingPossible = headsUpOn(date) !== undefined;
        const isExpectedDay = expectedOn(date) !== undefined;
        const isLate = date === lateDay;
        const hasEncounter = encounterDates.includes(date);
        const cycleEstimate = cycleEstimateOn(date);
        const isFertile = fertileOn(date) !== undefined;
        const isOvulation = ovulationDays.includes(date);
        const isEggBehind = isOvulation && !isRecorded && !isExpectedDay;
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
                if (index === 0) firstDay.current = button;
                if (isSelected) selectedDay.current = button;
              }}
              type="button"
              aria-pressed={isSelected}
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                date > today && "font-semibold",
                isExpectedDay && "font-extrabold text-accent-foreground",
                isEggBehind && "font-extrabold text-lilac-foreground",
                isLate && "text-past-estimate line-through",
                (isOnPeriod || isToday || isSelected) && "font-black",
                isSelected && "text-primary-foreground",
              )}
              onClick={({ currentTarget }) => {
                onPress(date, currentTarget);
              }}
            >
              {isSelected && (
                <Disc
                  className={cn(
                    "bg-foreground",
                    isRecorded ||
                      isIncomplete ||
                      isExpectedDay ||
                      isFertile ||
                      isEggBehind ||
                      isLate
                      ? "top-0.75 size-6.5"
                      : "top-0 size-8",
                  )}
                />
              )}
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
  );
}

function WeekRun({
  days,
  joined,
  index,
  column,
  strip,
  className,
}: {
  readonly days: readonly boolean[];
  readonly joined?: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly strip?: "recorded" | "ahead" | "expected" | "fertile" | "late";
  readonly className: string;
}) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  return (
    <span
      aria-hidden="true"
      data-strip={strip}
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-8 rounded-full",
        className,
        joined?.[index] && "rounded-l-none border-l-0",
        joined?.[index + length + 1] && "rounded-r-none border-r-0",
      )}
      style={{ width: `${String(length * 100)}%` }}
    />
  );
}
