import type { CalendarDate } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { useRef, useState } from "react";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { gapOutline } from "../../src/app/gap-swatch.tsx";
import {
  dayText,
  MonthName,
  MonthTurns,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { accountOf, periodsOf } from "../632/scenes.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { useTaps } from "../use-taps.ts";
import { DayCard } from "./day-card.tsx";
import { MarksSheet } from "./marks-sheet.tsx";
import {
  DayMarks,
  EggOutline,
  lateOutline,
  type Look,
  periodLooks,
  fertileBand,
  groupsOf,
} from "./marks.tsx";
import { type CycleScene, daysOf, type MonthMarks } from "./scenes.ts";

const none: readonly string[] = [];
const openMarks = ["What do the marks mean?"];

export function DraftCalendar({
  scene,
  look = "circles",
  isSheetOpen = false,
}: {
  readonly scene: CycleScene;
  readonly look?: Look;
  readonly isSheetOpen?: boolean;
}) {
  const { today, shown = today } = scene;
  useTaps(isSheetOpen ? openMarks : none);
  const [account] = useState(() => accountOf(scene));
  const [selected, setSelected] = useState(scene.selected ?? today);
  const [opening, setOpening] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const returnTo = useRef<HTMLButtonElement>(null);
  const marks = daysOf(scene);
  const open = (opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setOpening(opening + 1);
    setIsOpen(true);
  };
  const card = (
    <DayCard scene={scene} day={selected} look={look} onOpen={open} />
  );
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1 id="draft-month" className="flex-auto narrow:text-4xl">
          <MonthName shown={shown} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          <MonthTurns
            shown={shown}
            onTurn={() => undefined}
            className="bg-card text-card-foreground shadow-control"
          />
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <Days
          marks={marks}
          look={look}

          today={today}
          selected={selected}
          onPress={(day, opener) => {
            if (day === selected) open(opener);
            else setSelected(day);
          }}
        />
      </div>
      {!scene.shown && card}
      <MarksSheet shown={shown} groups={groupsOf(marks, look)} />
      <DayDetailDrawer
        isOpen={isOpen}
        opening={opening}
        onClose={() => {
          setIsOpen(false);
        }}
        finalFocus={returnTo}
        account={account}
        periods={periodsOf(scene)}
        gaps={[]}
        day={selected}
      />
    </ShellFrame>
  );
}

function Days({
  marks,
  look,
  today,
  selected,
  onPress,
}: {
  readonly marks: MonthMarks;
  readonly look: Look;
  readonly today: CalendarDate;
  readonly selected: CalendarDate;
  readonly onPress: (day: CalendarDate, opener: HTMLButtonElement) => void;
}) {
  const { days, blanks, passed, ahead, expected, fertile, incomplete, late } =
    marks;
  const period = periodLooks[look];
  const Shape = look === "circles" ? Circle : Run;
  return (
    <ol
      className="grid grid-cols-7 gap-y-3.5 pb-2"
      aria-labelledby="draft-month"
    >
      {days.map((day, index) => {
        const isToday = day === today;
        const isSelected = day === selected;
        const isPassed = passed[index] === true;
        const isAhead = ahead[index] === true;
        const isOnSolid = isPassed && look !== "soft";
        const isOvulation =
          marks.ovulation[index] === true && !isPassed && !isAhead;
        const isOutlined =
          isAhead ||
          expected[index] === true ||
          incomplete[index] === true ||
          fertile[index] === true ||
          isOvulation ||
          late[index] === true;
        const run = {
          index,
          column: (blanks + index) % 7,
        };
        return (
          <li
            key={day}
            className="relative"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <Run {...run} days={incomplete} className={gapOutline} />
            <Run {...run} days={fertile} isJoined className={fertileBand} />
            <Shape
              {...run}
              days={passed}
              after={ahead}
              isJoined
              className={period.recorded}
            />
            <Shape
              {...run}
              days={ahead}
              before={passed}
              isJoined
              className={period.ahead}
            />
            <Shape
              {...run}
              days={expected}
              isJoined
              isOpenEnded={marks.expectedContinues}
              className={period.expected}
            />
            <Circle {...run} days={late} className={lateOutline} />
            {isOvulation && (
              <EggOutline className="pointer-events-none absolute top-0.75 left-1/2 h-6.5 w-9.5 -translate-x-1/2" />
            )}
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={({ currentTarget }) => {
                onPress(day, currentTarget);
              }}
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                day > today && "font-semibold",
                expected[index] && "font-extrabold text-accent-foreground",
                isOvulation && "font-extrabold text-lilac-foreground",
                late[index] && "text-past-estimate line-through",
                (isPassed || isToday || isSelected) && "font-black",
                (isOnSolid || isSelected) && "text-primary-foreground",
                isOnSolid && isSelected && "text-primary",
              )}
            >
              {isSelected && (
                <span
                  className={cn(
                    "absolute left-1/2 -translate-x-1/2 rounded-full",
                    isOutlined || isPassed
                      ? "top-0.75 size-6.5"
                      : "top-0 size-8",
                    isOnSolid ? "bg-card" : "bg-foreground",
                  )}
                />
              )}
              {isToday && !isSelected && (
                <span
                  className={cn(
                    "absolute top-6.25 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full",
                    isOnSolid ? "bg-card" : "bg-foreground",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className="relative flex h-8 items-center"
              >
                {index + 1}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, isPassed || isAhead)}
                {isAhead && ", ahead"}
                {expected[index] && ", expected period"}
                {marks.ovulation[index] && ", estimated ovulation"}
                {late[index] && ", late period, expected this day"}
                {fertile[index] && ", estimated fertile window"}
                {incomplete[index] && ", incomplete history"}
                {marks.spotting[index] && ", spotting"}
                {marks.headsUp[index] && ", spotting possible"}
                {marks.logs[index] && ", logged"}
                {marks.intimacy[index] && ", intimacy"}
              </span>
              <span
                aria-hidden="true"
                className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75"
              >
                <DayMarks marks={marks} index={index} />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

interface ShapeProps {
  readonly days: readonly boolean[];
  readonly before?: readonly boolean[];
  readonly after?: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly className: string;
  readonly isJoined?: boolean;
  readonly isOpenEnded?: boolean;
}

const Circle = ({ days, index, className }: ShapeProps) =>
  days[index] && (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-0 left-1/2 size-8 -translate-x-1/2 rounded-full",
        className,
      )}
    />
  );

function Run({
  days,
  before = [],
  after = [],
  index,
  column,
  className,
  isJoined = false,
  isOpenEnded = false,
}: ShapeProps) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  const next = index + length;
  const isFromBefore = days[index - 1] === true || before[index - 1] === true;
  const goesOn =
    next === days.length
      ? isOpenEnded
      : days[next] === true || after[next] === true;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-8 rounded-full",
        className,
        isJoined && isFromBefore && "rounded-l-none border-l-0",
        isJoined && goesOn && "rounded-r-none border-r-0",
      )}
      style={{ width: `${String(length * 100)}%` }}
    />
  );
}
