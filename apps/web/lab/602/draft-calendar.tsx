import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth } from "@bloom/domain";
import { cn } from "cn";
import { LoggedIcon, SpottingIcon } from "#ui/icons";
import { GapSwatch } from "../../src/app/gap-swatch.tsx";
import {
  Band,
  dayText,
  Disc,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { ShellFrame } from "../shell-frame.tsx";
import { midPeriod, midPeriodAccount } from "./story.ts";

const doNothing = () => undefined;
const { today, period } = midPeriod;
const { days, blanks } = calendarMonth(today);
const recorded = recordedDays(days, [
  { start: days[0] ?? today, end: days[4] ?? today },
  period,
]);
const passed = days.map(
  (date, index) => recorded[index] === true && date <= today,
);
const ahead = days.map(
  (date, index) => recorded[index] === true && date > today,
);

const markers = [
  { name: "Period", drawing: <Swatch className="w-7.5 bg-primary" /> },
  {
    name: "Days ahead",
    drawing: <Swatch className="w-7.5 border-2 border-primary bg-accent" />,
  },
  { name: "Incomplete", drawing: <GapSwatch /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LoggedIcon /> },
  { name: "Today", drawing: <Swatch className="w-5 bg-foreground" /> },
];

function Swatch({ className }: { readonly className: string }) {
  return <span className={cn("h-5 rounded-full", className)} />;
}

function Key() {
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))] gap-x-2.5 gap-y-3">
        {markers.map(({ name, drawing }) => (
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
  );
}

export function CalendarAhead() {
  return (
    <ShellFrame account={midPeriodAccount} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1 id="calendar-month" className="flex-auto narrow:text-4xl">
          <MonthName shown={today} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          <MonthTurns
            shown={today}
            onTurn={doNothing}
            className="bg-card text-card-foreground shadow-control"
          />
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-2.5 pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <ol
          className="grid grid-cols-7 gap-y-3.5 pb-2"
          aria-labelledby="calendar-month"
        >
          {days.map((date, index) => {
            const column = (blanks + index) % 7;
            const isToday = date === today;
            return (
              <li
                key={date}
                style={
                  index === 0 ? { gridColumnStart: blanks + 1 } : undefined
                }
              >
                <button
                  type="button"
                  className={cn(
                    "relative flex h-12 w-full flex-col items-center text-lg font-extrabold",
                    passed[index] === true &&
                      "font-black text-primary-foreground",
                  )}
                >
                  <Band
                    days={passed}
                    index={index}
                    column={column}
                    className={cn(
                      "inset-y-auto top-0 h-8 bg-primary",
                      ahead[index + 1] && column < 6 && "rounded-r-none",
                    )}
                  />
                  <Band
                    days={ahead}
                    index={index}
                    column={column}
                    className={cn(
                      "inset-y-auto top-0 h-8 border-y-2 border-primary bg-accent",
                      passed[index - 1] && column > 0 && "rounded-l-none",
                      column === 0 && "border-l-2",
                      (column === 6 || !ahead[index + 1]) && "border-r-2",
                    )}
                  />
                  {isToday && <Disc className="top-0 size-8 bg-foreground" />}
                  <span
                    aria-hidden="true"
                    className="relative flex h-8 items-center"
                  >
                    {index + 1}
                  </span>
                  <span className="sr-only">
                    {dayText(date, isToday, recorded[index] === true)}
                    {ahead[index] && ", ahead"}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <Key />
    </ShellFrame>
  );
}
