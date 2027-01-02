import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { SpottingIcon } from "#ui/icons";
import { Band } from "../632/band.tsx";
import { LogMark } from "../632/marks.tsx";
import { GapSwatch } from "../../src/app/gap-swatch.tsx";
import {
  dayText,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { Disc } from "../disc.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { EstimateMark, expectedDay, period } from "./parts.tsx";

const key: readonly { readonly name: string; readonly drawing: ReactNode }[] = [
  {
    name: "Period",
    drawing: <span className="h-5 w-7.5 rounded-full bg-primary" />,
  },
  {
    name: "Period may start",
    drawing: <EstimateMark className="h-5 w-7.5" />,
  },
  {
    name: "Past estimate",
    drawing: <EstimateMark isPast className="h-5 w-7.5" />,
  },
  { name: "Incomplete", drawing: <GapSwatch /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LogMark /> },
  {
    name: "Today",
    drawing: <span className="size-5 rounded-full bg-foreground" />,
  },
];

export function DraftCalendar({ today }: { readonly today: CalendarDate }) {
  const { days, blanks } = calendarMonth(today);
  const recorded = recordedDays(days, [period]);
  const isPast = today > expectedDay;
  return (
    <ShellFrame
      account={accountWith({ today, periods: [period] })}
      path={webRoutes.calendar}
    >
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
        <ol
          className="grid grid-cols-7 gap-y-3.5 pb-2"
          aria-labelledby="draft-month"
        >
          {days.map((day, index) => {
            const isToday = day === today;
            const isRecorded = recorded[index] === true;
            const isExpected = day === expectedDay;
            return (
              <li
                key={day}
                style={
                  index === 0 ? { gridColumnStart: blanks + 1 } : undefined
                }
              >
                <button
                  type="button"
                  className={cn(
                    "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                    (isRecorded || isToday) &&
                      "font-black text-primary-foreground",
                    isExpected &&
                      isPast &&
                      "text-muted-foreground line-through",
                  )}
                >
                  <Band
                    days={recorded}
                    index={index}
                    column={(blanks + index) % 7}
                    className="inset-y-auto top-0 h-8 bg-primary"
                  />
                  {isExpected && (
                    <EstimateMark
                      isPast={isPast}
                      className="absolute inset-x-0 top-0 h-8"
                    />
                  )}
                  {isToday && <Disc className="top-0 size-8 bg-foreground" />}
                  <span
                    aria-hidden="true"
                    className="relative flex h-8 items-center"
                  >
                    {index + 1}
                  </span>
                  <span className="sr-only">
                    {dayText(day, isToday, isRecorded)}
                    {isExpected &&
                      (isPast ? ", past estimate" : ", period may start")}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <section
        className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
        aria-labelledby="draft-key"
      >
        <h2 id="draft-key" className="mb-3 text-md font-black">
          Key
        </h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))] gap-x-2.5 gap-y-3">
          {key.map(({ name, drawing }) => (
            <li
              key={name}
              className="flex items-center gap-2.5 text-base font-bold"
            >
              <span aria-hidden="true" className="flex w-7.5 justify-center">
                {drawing}
              </span>
              {name}
            </li>
          ))}
        </ul>
      </section>
    </ShellFrame>
  );
}
