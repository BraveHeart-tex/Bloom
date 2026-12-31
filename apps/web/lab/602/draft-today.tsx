import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HappyIcon, MediumFlowIcon, SymptomsIcon } from "#ui/icons";
import { ShellFrame } from "../shell-frame.tsx";
import { TextAction } from "./draft-sheet.tsx";
import { recordedAhead } from "./story.ts";

const tiles = [
  {
    label: "Flow",
    icon: <MediumFlowIcon />,
    color: "bg-secondary text-secondary-foreground",
  },
  {
    label: "Symptoms",
    icon: <SymptomsIcon />,
    color: "bg-butter text-butter-foreground",
  },
  {
    label: "Mood",
    icon: <HappyIcon />,
    color: "bg-mint text-mint-foreground",
  },
];

const days = [
  { letter: "T", day: "31" },
  { letter: "F", day: "1" },
  { letter: "S", day: "2" },
  { letter: "S", day: "3" },
  { letter: "M", day: "4" },
];

function DaysStrip() {
  return (
    <ol
      aria-label="Days of this period"
      className="relative mt-4 flex self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {days.map(({ letter, day }, index) => (
        <li key={day} className="flex flex-1 flex-col gap-1.5">
          <span
            aria-hidden="true"
            className="text-center text-3xs font-extrabold text-muted-foreground"
          >
            {letter}
          </span>
          <span
            className={cn(
              "relative flex h-10 items-center justify-center font-black",
              index === 0
                ? "rounded-l-full bg-primary text-primary-foreground"
                : "border-y-2 border-primary bg-accent text-foreground",
              index === days.length - 1 && "rounded-r-full border-r-2",
            )}
          >
            {index === 0 && (
              <span className="absolute left-1/2 size-9 -translate-x-1/2 rounded-full bg-foreground" />
            )}
            <span className="relative">{day}</span>
            {index === 0 && <span className="sr-only">, today</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function DraftToday({
  inFocalArea,
  action,
}: {
  readonly inFocalArea?: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <ShellFrame account={recordedAhead} path={webRoutes.today}>
      <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-8 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <Companion pose="hugging" className="size-37.5" />
        <h1 className="relative leading-[1.05]">
          <span className="mb-1.5 block text-lg font-extrabold tracking-normal text-muted-foreground">
            Your period
          </span>{" "}
          <span className="block text-6xl narrow:text-5xl">
            December 31 to January 4
          </span>
        </h1>
        {inFocalArea}
      </section>
      {action}
      <section
        aria-labelledby="today-logging"
        className="flex flex-col gap-4 self-stretch"
      >
        <h2 id="today-logging" className="text-xl font-black">
          Log today
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {tiles.map(({ label, icon, color }) => (
            <Button
              key={label}
              variant="ghost"
              className="h-24 min-w-0 flex-col gap-2 rounded-xl bg-card p-0 text-xs leading-[1.15] font-bold text-card-foreground shadow-card"
            >
              <span
                className={cn(
                  "flex size-12 items-center justify-center rounded-md",
                  color,
                )}
              >
                {icon}
              </span>
              <span>{label}</span>
            </Button>
          ))}
        </div>
      </section>
    </ShellFrame>
  );
}

const change = <Button className="w-full">Change last day</Button>;

export const TodayDates = () => <DraftToday action={change} />;

export const TodayStrip = () => (
  <DraftToday inFocalArea={<DaysStrip />} action={change} />
);

export const TodayQuiet = () => (
  <DraftToday
    inFocalArea={
      <TextAction className="relative mt-2">Change last day</TextAction>
    }
  />
);
