import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { dateRange } from "../../src/app/dates.ts";
import { DraftToday, Headline } from "./draft-today.tsx";
import { duringPeriod, period } from "./parts.tsx";

export function DraftLastDay({
  inFocal,
  children,
}: {
  readonly inFocal?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <DraftToday
      today={duringPeriod}
      pose="hugging"
      focal={
        <>
          <Headline above="Your period">
            {dateRange(period.start, period.end)}
          </Headline>
          {inFocal}
        </>
      }
    >
      <Button className="w-full">Change last day</Button>
      {children}
    </DraftToday>
  );
}
