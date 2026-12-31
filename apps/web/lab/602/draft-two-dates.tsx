import { addDays, type CalendarDate } from "@bloom/domain";
import { useState } from "react";
import { Month } from "../../src/app/month.tsx";
import { DateTile } from "./date-tile.tsx";
import {
  Actions,
  Hint,
  OnToday,
  type Problem,
  Sheet,
  TextAction,
} from "./draft-sheet.tsx";
import { today } from "./story.ts";

export function TwoDates({
  usualLength,
  end: initialEnd,
  opensOnEnd = false,
  problem: initialProblem,
}: {
  readonly usualLength?: number;
  readonly end?: CalendarDate;
  readonly opensOnEnd?: boolean;
  readonly problem?: Problem;
}) {
  const [start, setStart] = useState(today);
  const [chosenEnd, setChosenEnd] = useState(initialEnd);
  const [isFilling, setIsFilling] = useState(usualLength !== undefined);
  const [isEnd, setIsEnd] = useState(opensOnEnd);
  const [problem, setProblem] = useState(initialProblem);
  const usualEnd = usualLength && addDays(start, usualLength - 1);
  const filled =
    isFilling && usualEnd && usualEnd >= today ? usualEnd : undefined;
  const end = filled ?? chosenEnd;
  const isRefused = problem !== undefined;
  const setEnd = (date: CalendarDate | undefined) => {
    setIsFilling(false);
    setChosenEnd(date);
    setProblem(undefined);
  };
  const other = isEnd ? start : end;
  return (
    <OnToday>
      <Sheet title="Record period">
        <div role="group" aria-label="Period dates" className="flex gap-2.5">
          <DateTile
            name="First day"
            date={start}
            isChosen={!isEnd}
            isRefused={isRefused}
            onChoose={() => {
              setIsEnd(false);
            }}
          />
          <DateTile
            name="Last day"
            date={end}
            isChosen={isEnd}
            isRefused={isRefused}
            onChoose={() => {
              setIsEnd(true);
            }}
          />
        </div>
        <Month
          key={String(isEnd)}
          today={today}
          periods={[]}
          chosen={isEnd ? end : start}
          other={
            other && { date: other, name: isEnd ? "first day" : "last day" }
          }
          joined={end && !isRefused ? { start, end } : undefined}
          isRefused={isRefused}
          onChoose={(date) => {
            if (isEnd) setEnd(date);
            else setStart(date);
          }}
        />
        <Actions name="Save period" problem={problem}>
          <div className="flex min-h-11 items-center gap-2">
            {end === undefined && (
              <Hint>Leave the last day empty if you don’t know it.</Hint>
            )}
            {filled && (
              <Hint>Last day filled in from your usual period length.</Hint>
            )}
            {end && (
              <TextAction
                className={filled ? "-mr-3.5" : "-ml-3.5"}
                onClick={() => {
                  setEnd(undefined);
                }}
              >
                Remove last day
              </TextAction>
            )}
          </div>
        </Actions>
      </Sheet>
    </OnToday>
  );
}
