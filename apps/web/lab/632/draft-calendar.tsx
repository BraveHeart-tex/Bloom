import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import type { ReactNode } from "react";
import { IntimacyIcon, SpottingIcon } from "#ui/icons";
import { gapOutline } from "../../src/app/gap-swatch.tsx";
import {
  Band,
  dayText,
  MonthName,
  MonthTurns,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { KeyFooter, KeyLine, KeyOnRequest } from "./keys.tsx";
import {
  EstimateMark,
  keyOf,
  LogMark,
  type Look,
  PossibleSpottingIcon,
  TodayMark,
} from "./marks.tsx";
import { type Mark, marksOf, type Scene } from "./scenes.ts";

export function DraftCalendar({
  scene,
  look,
  isKeyOpen = false,
  children,
}: {
  readonly scene: Scene;
  readonly look: Look;
  readonly isKeyOpen?: boolean;
  readonly children?: ReactNode;
}) {
  const { today } = scene;
  const marks = marksOf(scene);
  const entries = keyOf(marks, look);
  return (
    <ShellFrame account={accountWith({ today })} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1 id="draft-month" className="flex-auto narrow:text-4xl">
          <MonthName shown={today} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          <MonthTurns
            shown={today}
            onTurn={() => undefined}
            className="bg-card text-card-foreground shadow-control"
          />
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <Days marks={marks} look={look} />
        {look === "underline" && <KeyFooter entries={entries} />}
      </div>
      {look === "ring" && <KeyLine entries={entries} />}
      {look === "cutout" && (
        <KeyOnRequest entries={entries} month={today} startsOpen={isKeyOpen} />
      )}
      {children}
    </ShellFrame>
  );
}

function Days({ marks, look }: { readonly marks: Mark; readonly look: Look }) {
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
        const isCutOut = isToday && isPassed && look === "cutout";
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
            {look === "underline" && (
              <WeekRun {...run} days={marks.headsUp}>
                <span className="mx-2 mt-8.25 block h-4.5 rounded-full bg-secondary" />
              </WeekRun>
            )}
            <button
              type="button"
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                isPassed && "font-black text-primary-foreground",
                isToday && "font-black",
                isToday &&
                  !isPassed &&
                  look === "cutout" &&
                  "text-primary-foreground",
                isCutOut && "text-primary",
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
              {isToday && <TodayMark look={look} isOnBand={isPassed} />}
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
                {marks.logs[index] && <LogMark look={look} />}
                {marks.intimacy[index] && <IntimacyIcon />}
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
