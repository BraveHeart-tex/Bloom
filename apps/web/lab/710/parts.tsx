import { webRoutes } from "@bloom/contracts/web-routes";
import { addDays, formatCalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { ChevronIcon, InfoIcon, PlusIcon } from "#ui/icons";
import { dayText } from "../../src/app/month.tsx";
import { LogToday, RowIcon } from "../685/parts.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import type { Scene } from "./story.ts";

export function TodayScreen({
  scene,
  heroClassName,
  children,
}: {
  readonly scene: Scene;
  readonly heroClassName?: string;
  readonly children: ReactNode;
}) {
  const { today, start, end, rows } = scene;
  return (
    <ShellFrame
      account={accountWith({ today, periods: [{ start, end }] })}
      path={webRoutes.today}
    >
      <section
        className={cn(
          "relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-6",
          heroClassName,
        )}
      >
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        {children}
      </section>
      <Button className="w-full">
        <PlusIcon />
        Log period
      </Button>
      <LogToday />
      <section
        aria-labelledby="more-estimates"
        className="flex flex-col gap-3 self-stretch"
      >
        <h2 id="more-estimates" className="text-2xl font-black">
          More estimates
        </h2>
        <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
          {rows.map(({ name, value }) => (
            <li key={name}>
              <button
                type="button"
                className="flex min-h-14.5 w-full items-center gap-3 py-2 pr-3 pl-3.5 text-left"
              >
                <RowIcon name={name} />
                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-bold">{name}</span>{" "}
                  <span className="text-md font-bold text-muted-foreground">
                    {value}
                  </span>
                </span>
                <span className="text-muted-foreground">
                  <ChevronIcon />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mx-1 text-sm font-bold text-muted-foreground">
          Don’t use these to prevent pregnancy.
        </p>
      </section>
    </ShellFrame>
  );
}

export function ExpectedDate({
  date,
  className,
}: {
  readonly date: string;
  readonly className?: string;
}) {
  return (
    <p
      className={cn(
        "relative flex items-center text-lg font-extrabold text-muted-foreground",
        className,
      )}
    >
      {date}
      <button
        type="button"
        aria-label="How this is estimated"
        className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-accent-foreground"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-card">
          <InfoIcon />
        </span>
      </button>
    </p>
  );
}

const hatching =
  "border-y-2 border-dashed border-primary bg-accent bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--primary)_34%,transparent)_0_2px,transparent_2px_6px)]";

export function WeekStrip({
  scene: { today, expected },
}: {
  readonly scene: Scene;
}) {
  const week = [0, 1, 2, 3, 4, 5, 6].map((days) => addDays(today, days));
  return (
    <ol
      aria-label="This week"
      className="relative mt-4 grid grid-cols-7 self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {week.map((day) => {
        const isToday = day === today;
        const isExpected = expected.from <= day && day <= expected.to;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <span
              aria-hidden="true"
              className="text-center text-3xs font-extrabold text-muted-foreground"
            >
              {formatCalendarDate(day, { weekday: "narrow" })}
            </span>
            <span
              className={cn(
                "flex h-10 items-center justify-center font-black",
                isExpected && hatching,
                day === expected.from && "rounded-l-full border-l-2",
                day === expected.to && "rounded-r-full border-r-2",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  isToday &&
                    "flex items-center justify-center rounded-full bg-foreground text-card",
                  isToday && (isExpected ? "size-7" : "size-10"),
                )}
              >
                {formatCalendarDate(day, { day: "numeric" })}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, false)}
                {isExpected && ", period expected"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
