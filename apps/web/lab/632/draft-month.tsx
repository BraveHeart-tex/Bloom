import { webRoutes } from "@bloom/contracts/web-routes";
import type { CalendarDate } from "@bloom/domain";
import type { ReactNode } from "react";
import { MonthName, MonthTurns, WeekdayLetters } from "../../src/app/month.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

export function DraftMonth({
  today,
  shown = today,
  isLoading = false,
  below,
  children,
}: {
  readonly today: CalendarDate;
  readonly shown?: CalendarDate;
  readonly isLoading?: boolean;
  readonly below?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <ShellFrame account={accountWith({ today })} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1 id="draft-month" className="flex-auto narrow:text-4xl">
          <MonthName shown={shown} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          {isLoading ? (
            [0, 1].map((turn) => (
              <div
                key={turn}
                aria-hidden="true"
                className="size-11 rounded-full bg-card shadow-control"
              />
            ))
          ) : (
            <MonthTurns
              shown={shown}
              onTurn={() => undefined}
              className="bg-card text-card-foreground shadow-control"
            />
          )}
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        {children}
      </div>
      {below}
    </ShellFrame>
  );
}
