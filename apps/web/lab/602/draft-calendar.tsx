import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth } from "@bloom/domain";
import { cn } from "cn";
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

type Look = "outline" | "line";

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

const aheadLooks = {
  outline: "h-8 border-y-2 border-primary bg-accent",
  line: "top-6.5 h-1.5 bg-primary",
} satisfies Record<Look, string>;

function Key({ look }: { readonly look: Look }) {
  const markers = [
    { name: "Period", drawing: "h-5 w-7.5 bg-primary" },
    {
      name: "Period, days ahead",
      drawing:
        look === "outline"
          ? "h-5 w-7.5 border-2 border-primary bg-accent"
          : "h-1.5 w-7.5 bg-primary",
    },
    { name: "Today", drawing: "size-5 bg-foreground" },
  ];
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="flex flex-col gap-3">
        {markers.map(({ name, drawing }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-base font-bold"
          >
            <span aria-hidden="true" className="flex w-7.5 justify-center">
              <span className={cn("rounded-full", drawing)} />
            </span>
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CalendarAhead({ look }: { readonly look: Look }) {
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
                    className="inset-y-auto top-0 h-8 bg-primary"
                  />
                  <Band
                    days={ahead}
                    index={index}
                    column={column}
                    className={cn("inset-y-auto top-0", aheadLooks[look])}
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
      <Key look={look} />
    </ShellFrame>
  );
}
