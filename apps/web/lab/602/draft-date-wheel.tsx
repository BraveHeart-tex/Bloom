import { addDays, type CalendarDate } from "@bloom/domain";
import { useState } from "react";
import { weekdayDate } from "../../src/app/dates.ts";
import { DateTile } from "./date-tile.tsx";
import { Actions, Hint, OnToday, Sheet } from "./draft-sheet.tsx";
import { Wheel } from "./draft-wheel.tsx";
import { today } from "./story.ts";

const firstDays = Array.from({ length: 60 }, (_, index) =>
  addDays(today, index - 59),
);

export function DatesOnWheel({
  end: initial,
  filled,
  opensOnEnd = false,
}: {
  readonly end?: CalendarDate;
  readonly filled?: CalendarDate;
  readonly opensOnEnd?: boolean;
}) {
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(initial ?? filled);
  const [isEnd, setIsEnd] = useState(opensOnEnd);
  const [opening, setOpening] = useState({ start, end });
  const lastDays: CalendarDate[] = [];
  for (
    let day = opening.start;
    day <= addDays(today, 14);
    day = addDays(day, 1)
  )
    lastDays.push(day);
  const choose = (field: boolean) => () => {
    setOpening({ start, end });
    setIsEnd(field);
  };
  return (
    <OnToday>
      <Sheet title="Record period">
        <div role="group" aria-label="Period dates" className="flex gap-2.5">
          <DateTile
            name="First day"
            date={start}
            isChosen={!isEnd}
            onChoose={choose(false)}
          />
          <DateTile
            name="Last day"
            date={end}
            isChosen={isEnd}
            onChoose={choose(true)}
          />
        </div>
        {isEnd ? (
          <Wheel
            key="end"
            name="Last day"
            rows={["Not recorded", ...lastDays.map((day) => shortDay(day))]}
            start={opening.end ? lastDays.indexOf(opening.end) + 1 : 0}
            onTurn={(row) => {
              setEnd(lastDays[row - 1]);
            }}
          />
        ) : (
          <Wheel
            key="start"
            name="First day"
            rows={firstDays.map((day) => shortDay(day))}
            start={firstDays.indexOf(opening.start)}
            onTurn={(row) => {
              const day = firstDays[row];
              if (day) setStart(day);
            }}
          />
        )}
        <Actions name="Save period">
          <div className="flex min-h-11 items-center">
            {end === undefined ? (
              <Hint>Leave the last day empty if you don’t know it.</Hint>
            ) : (
              end === filled && (
                <Hint>Last day filled in from your usual period length.</Hint>
              )
            )}
          </div>
        </Actions>
      </Sheet>
    </OnToday>
  );
}

const shortDay = (day: CalendarDate) => weekdayDate(day, "short");
