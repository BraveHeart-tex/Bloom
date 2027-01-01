import { cn } from "cn";
import type { CalendarDate } from "@bloom/domain";
import { type ReactNode, useRef, useState } from "react";
import { PossibleSpottingIcon, SpottingIcon } from "#ui/icons";
import { gapOutline } from "../../src/app/gap-swatch.tsx";
import { dayText } from "../../src/app/month.tsx";
import { Band } from "./band.tsx";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { MarksLink } from "./marks-link.tsx";
import { useTaps } from "../use-taps.ts";
import { DayCard } from "./day-card.tsx";
import { DraftMonth } from "./draft-month.tsx";
import {
  EstimateMark,
  IntimacyMark,
  keyOf,
  LogMark,
  SelectedMark,
  TodayLine,
} from "./marks.tsx";
import {
  accountOf,
  type Mark,
  marksOf,
  periodsOf,
  type Scene,
} from "./scenes.ts";

const none: readonly string[] = [];
const openKey = ["What do the marks mean?"];

export function DraftCalendar({
  scene,
  isKeyOpen = false,
}: {
  readonly scene: Scene;
  readonly isKeyOpen?: boolean;
}) {
  const { today } = scene;
  useTaps(isKeyOpen ? openKey : none);
  const [account] = useState(() => accountOf(scene));
  const [selected, setSelected] = useState(scene.selected ?? today);
  const [opening, setOpening] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const returnTo = useRef<HTMLButtonElement>(null);
  const marks = marksOf(scene);
  const open = (opener: HTMLButtonElement) => {
    returnTo.current = opener;
    setOpening(opening + 1);
    setIsOpen(true);
  };
  return (
    <DraftMonth
      account={account}
      shown={today}
      below={
        <>
          <DayCard scene={scene} day={selected} onOpen={open} />
          <MarksLink shown={today} marks={keyOf(marks)} />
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
        </>
      }
    >
      <Days
        marks={marks}
        selected={selected}
        onPress={(day, opener) => {
          if (day === selected) open(opener);
          else setSelected(day);
        }}
      />
    </DraftMonth>
  );
}

function Days({
  marks,
  selected,
  onPress,
}: {
  readonly marks: Mark;
  readonly selected: CalendarDate;
  readonly onPress: (day: CalendarDate, opener: HTMLButtonElement) => void;
}) {
  const { days, blanks, passed, ahead, incomplete } = marks;
  return (
    <ol
      className="grid grid-cols-7 gap-y-3.5 pb-2"
      aria-labelledby="draft-month"
    >
      {days.map((day, index) => {
        const column = (blanks + index) % 7;
        const run = { index, column };
        const isToday = marks.today[index] === true;
        const isPassed = passed[index] === true;
        const isSelected = day === selected;
        const isOnBand =
          isPassed ||
          ahead[index] === true ||
          incomplete[index] === true ||
          marks.estimate[index] === true;
        return (
          <li
            key={day}
            className="relative"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <WeekRun {...run} days={incomplete}>
              <span className={cn("block h-8 rounded-full", gapOutline)} />
            </WeekRun>
            <WeekRun {...run} days={marks.estimate}>
              <EstimateMark className="block h-8" />
            </WeekRun>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={({ currentTarget }) => {
                onPress(day, currentTarget);
              }}
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                isPassed && "font-black text-primary-foreground",
                isToday && "font-black",
                isSelected && "font-black text-primary-foreground",
                isSelected && isPassed && "text-primary",
              )}
            >
              <Band
                {...run}
                days={passed}
                className={cn(
                  "inset-y-auto top-0 h-8 bg-primary",
                  ahead[index + 1] && column < 6 && "rounded-r-none",
                )}
              />
              <Band
                {...run}
                days={ahead}
                className={cn(
                  "inset-y-auto top-0 h-8 border-y-2 border-primary bg-accent",
                  passed[index - 1] && column > 0 && "rounded-l-none",
                  column === 0 && "border-l-2",
                  (column === 6 || !ahead[index + 1]) && "border-r-2",
                )}
              />
              {isSelected && (
                <SelectedMark isOnPeriod={isPassed} isOnBand={isOnBand} />
              )}
              {isToday && !isSelected && <TodayLine isOnPeriod={isPassed} />}
              <span
                aria-hidden="true"
                className="relative flex h-8 items-center"
              >
                {index + 1}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, isPassed || ahead[index] === true)}
                {ahead[index] && ", ahead"}
                {marks.estimate[index] && ", period may start"}
                {incomplete[index] && ", incomplete history"}
                {marks.spotting[index] && ", spotting"}
                {marks.headsUp[index] && ", spotting possible"}
                {marks.logs[index] && ", logged"}
                {marks.intimacy[index] && ", intimacy"}
              </span>
              <span
                aria-hidden="true"
                className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75 has-[>:nth-child(4)]:gap-px"
              >
                {incomplete[index] && !incomplete[index - 1] && (
                  <span className="text-xs leading-none font-black text-muted-foreground">
                    ?
                  </span>
                )}
                {marks.spotting[index] && <SpottingIcon />}
                {marks.headsUp[index] && <PossibleSpottingIcon />}
                {marks.logs[index] && <LogMark />}
                {marks.intimacy[index] && <IntimacyMark />}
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
  index,
  column,
  children,
}: {
  readonly days: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly children: ReactNode;
}) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      style={{ width: `${String(length * 100)}%` }}
    >
      {children}
    </span>
  );
}
