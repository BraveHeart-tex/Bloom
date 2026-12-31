import { addMonths, calendarMonth } from "@bloom/domain";
import { useRef } from "react";
import { EmptyMonth } from "../../src/app/empty-month.tsx";
import { accountWith, date } from "../fixtures.ts";
import { DraftMonth } from "./draft-month.tsx";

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
    <DraftMonth
      account={account}
      shown={shown}
      below={
        <EmptyMonth
          account={account}
          shown={shown}
          today={today}
          periods={[period]}
          gaps={[]}
          firstDay={firstDay}
        />
      }
    >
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
    </DraftMonth>
  );
}
