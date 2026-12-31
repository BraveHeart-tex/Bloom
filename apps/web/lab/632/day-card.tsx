import type { CalendarDate } from "@bloom/domain";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { monthDay, weekdayDate } from "../../src/app/dates.ts";
import { PossibleSpottingIcon } from "./marks.tsx";
import { headsUpReason, type Scene, summaryOf } from "./scenes.ts";

type Open = (opener: HTMLButtonElement) => void;

export function DayCard({
  scene,
  day,
  onOpen,
}: {
  readonly scene: Scene;
  readonly day: CalendarDate;
  readonly onOpen: Open;
}) {
  const { today } = scene;
  const rows = summaryOf(scene, day);
  const reason = headsUpReason(scene, day);
  const isEmpty = rows.length === 0;
  if (isEmpty && day <= today)
    return (
      <EmptyDay day={day} isToday={day === today} onOpen={onOpen}>
        {reason && <HeadsUp reason={reason} />}
      </EmptyDay>
    );
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex flex-col gap-1.5 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="selected-day" className="text-xl font-black">
          {weekdayDate(day, "short")}
        </h2>
        {!isEmpty && (
          <Button
            variant="link"
            size="compact"
            className="-mr-3.5 font-black underline"
            onClick={({ currentTarget }) => {
              onOpen(currentTarget);
            }}
          >
            Edit
          </Button>
        )}
      </div>
      {!isEmpty && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-md">
          {rows.map(({ name, value }) => (
            <div key={name} className="contents">
              <dt className="font-semibold text-muted-foreground">{name}</dt>
              <dd className="font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {reason && <HeadsUp reason={reason} />}
      {day > today && (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          You can log this day from {monthDay(day)}.
        </p>
      )}
    </section>
  );
}

function EmptyDay({
  day,
  isToday,
  onOpen,
  children,
}: {
  readonly day: CalendarDate;
  readonly isToday: boolean;
  readonly onOpen: Open;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex items-center gap-3 self-stretch rounded-2xl bg-card py-3 pr-4.5 pl-3 text-card-foreground shadow-card"
    >
      <Companion pose="waving" className="size-28 shrink-0" />
      <div className="flex flex-1 flex-col items-start gap-2.5">
        <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
          {isToday ? "Nothing logged today" : "Nothing logged"}
        </h2>
        {children}
        <Button
          size="compact"
          className="px-5 font-black"
          onClick={({ currentTarget }) => {
            onOpen(currentTarget);
          }}
        >
          {isToday ? "Log today" : `Log ${monthDay(day)}`}
        </Button>
      </div>
    </section>
  );
}

function HeadsUp({ reason }: { readonly reason: string }) {
  return (
    <div className="flex items-center gap-2.5 text-sm leading-[1.45] text-muted-foreground">
      <PossibleSpottingIcon />
      <div>
        <p className="font-extrabold">Spotting possible</p>
        <p>{reason}</p>
      </div>
    </div>
  );
}
