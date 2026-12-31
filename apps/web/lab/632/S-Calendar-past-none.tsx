import { webRoutes } from "@bloom/contracts/web-routes";
import { addMonths, calendarMonth } from "@bloom/domain";
import { useRef } from "react";
import { EmptyMonth } from "../../src/app/empty-month.tsx";
import { MonthName, MonthTurns, WeekdayLetters } from "../../src/app/month.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

const today = date("2026-12-22");
const shown = addMonths(today, -1);
const period = {
  id: "synthetic-period-1",
  start: date("2026-12-08"),
  end: date("2026-12-12"),
  revision: 1,
};
const account = accountWith({ today, periods: [period] });
const { days, blanks } = calendarMonth(shown);

export function PastMonthNoMarks() {
  const firstDay = useRef<HTMLButtonElement>(null);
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
        <ol
          className="grid grid-cols-7 gap-y-3.5 pb-2"
          aria-labelledby="draft-month"
        >
          {days.map((day, index) => (
            <li
              key={day}
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            >
              <button
                ref={index === 0 ? firstDay : undefined}
                type="button"
                className="flex h-12 w-full flex-col items-center text-lg font-extrabold"
              >
                <span className="flex h-8 items-center">{index + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <EmptyMonth
        account={account}
        shown={shown}
        today={today}
        periods={[period]}
        gaps={[]}
        firstDay={firstDay}
      />
    </ShellFrame>
  );
}
