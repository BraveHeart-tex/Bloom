import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { PossibleSpottingIcon } from "#ui/icons";
import { dateRange, monthDay, weekdayDate } from "../../src/app/dates.ts";
import { summaryOf } from "../632/scenes.ts";
import {
  EggMark,
  type Look,
  fertileBand,
  lateOutline,
  periodLooks,
} from "./marks.tsx";
import { type CycleScene, isFertileOn, isIn } from "./scenes.ts";

interface Estimate {
  readonly name: string;
  readonly detail?: string | undefined;
  readonly drawing: ReactNode;
}

function estimatesOf(
  scene: CycleScene,
  day: CalendarDate,
  look: Look,
): readonly Estimate[] {
  const { today, ovulation, estimate, laterEstimate, lateSince } = scene;
  const expected = [estimate, laterEstimate].find((span) => isIn(day, span));
  const estimates: Estimate[] = [];
  if (day === ovulation && day >= today)
    estimates.push({ name: "Estimated ovulation", drawing: <EggMark /> });
  else if (isFertileOn(scene, day))
    estimates.push({
      name: "Estimated fertile window",
      drawing: <span className={cn("h-3 w-4.5 rounded-full", fertileBand)} />,
    });
  if (expected)
    estimates.push({
      name: "Expected period",
      detail: dateRange(
        expected.start,
        expected.end ?? expected.start,
        "short",
      ),
      drawing: (
        <span
          className={cn(
            "rounded-full",
            look === "circles" ? "size-4" : "h-3 w-4.5",
            periodLooks[look].expected,
          )}
        />
      ),
    });
  if (day === lateSince)
    estimates.push({
      name: "Late period",
      detail: `Expected ${monthDay(day, "short")}`,
      drawing: <span className={cn("size-4 rounded-full", lateOutline)} />,
    });
  if (scene.headsUp?.includes(day) && !scene.spotting?.includes(day))
    estimates.push({
      name: "Spotting possible",
      detail:
        estimate && !expected
          ? `Your period is expected ${monthDay(estimate.start, "short")}.`
          : undefined,
      drawing: <PossibleSpottingIcon />,
    });
  return estimates;
}

export function DayCard({
  scene,
  day,
  look,
  onOpen,
}: {
  readonly scene: CycleScene;
  readonly day: CalendarDate;
  readonly look: Look;
  readonly onOpen: (opener: HTMLButtonElement) => void;
}) {
  const { today } = scene;
  const rows = summaryOf(scene, day);
  const estimates = estimatesOf(scene, day, look);
  const isEmpty = rows.length === 0;
  const isToday = day === today;
  const open = (
    <Button
      variant={isEmpty ? "default" : "link"}
      size="compact"
      className={isEmpty ? "px-5 font-black" : "-mr-3.5 font-black underline"}
      onClick={({ currentTarget }) => {
        onOpen(currentTarget);
      }}
    >
      {isEmpty ? (isToday ? "Log today" : `Log ${monthDay(day)}`) : "Edit"}
    </Button>
  );
  const entries = !isEmpty && (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-md">
      {rows.map(({ name, value }) => (
        <div key={name} className="contents">
          <dt className="font-semibold text-muted-foreground">{name}</dt>
          <dd className="font-extrabold">{value}</dd>
        </div>
      ))}
    </dl>
  );
  const ahead = estimates.length > 0 && (
    <ul className="flex flex-col gap-2">
      {estimates.map(({ name, detail, drawing }) => (
        <li key={name} className="flex gap-2.5 text-md leading-[1.45]">
          <span
            aria-hidden="true"
            className="flex h-5.5 w-4.5 shrink-0 items-center justify-center"
          >
            {drawing}
          </span>
          <div>
            <p className="font-bold">{name}</p>
            {detail && (
              <p className="text-sm text-muted-foreground">{detail}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
    >
      {isEmpty && day <= today ? (
        <div className="-ml-1.5 flex items-center gap-3 pt-1.5">
          <Companion pose="waving" className="size-28 shrink-0" />
          <div className="flex flex-1 flex-col items-start gap-2.5">
            <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
              {isToday ? "Nothing logged today" : "Nothing logged"}
            </h2>
            {open}
          </div>
        </div>
      ) : (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 id="selected-day" className="text-xl font-black">
            {weekdayDate(day, "short")}
          </h2>
          {!isEmpty && open}
        </div>
      )}
      {entries}
      {ahead}
      {day > today && (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          You can log this day from {monthDay(day)}.
        </p>
      )}
    </section>
  );
}
