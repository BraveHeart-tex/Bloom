import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import {
  MediumFlowIcon,
  MoodTileIcon,
  PlusIcon,
  SymptomsIcon,
} from "#ui/icons";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

const account = accountWith({ today: date("2026-12-22") });

const possibleHatching =
  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--primary) 34%, transparent) 0 2px, transparent 2px 6px)";

const week = [
  { letter: "T", day: "22" },
  { letter: "W", day: "23" },
  { letter: "T", day: "24" },
  { letter: "F", day: "25" },
  { letter: "S", day: "26" },
  { letter: "S", day: "27" },
  { letter: "M", day: "28" },
];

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
    icon: <MoodTileIcon />,
    color: "bg-mint text-mint-foreground",
  },
];

function InfoIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5h.01" />
    </svg>
  );
}

function WeekDay({ letter, day }: { readonly letter: string; day: string }) {
  const isToday = day === "22";
  const isPossible = Number(day) >= 24;
  return (
    <li className="flex flex-1 flex-col gap-1.5">
      <span
        aria-hidden="true"
        className="text-center text-3xs font-extrabold text-muted-foreground"
      >
        {letter}
      </span>
      <span
        style={isPossible ? { backgroundImage: possibleHatching } : undefined}
        className={cn(
          "flex h-10 items-center justify-center font-black",
          isToday && "mx-auto w-10 rounded-full bg-foreground text-card",
          isPossible && "border-y-2 border-dashed border-primary bg-accent",
          day === "24" && "rounded-l-full border-l-2",
          day === "28" && "rounded-r-full border-r-2",
        )}
      >
        {day}
        <span className="sr-only">
          {isToday && ", today"}
          {isPossible && ", period may start"}
        </span>
      </span>
    </li>
  );
}

export function DraftTodayWindow({ headline }: { readonly headline: string }) {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-6 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <Companion pose="waving" className="size-37.5" />
        <h1 className="relative leading-[1.05]">
          <span className="mb-1.5 flex items-center justify-center text-lg font-extrabold tracking-normal text-muted-foreground">
            Your period may start
            <button
              type="button"
              aria-label="How this is estimated"
              className="-my-2.5 -mr-3 flex size-11 items-center justify-center text-accent-foreground"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-card">
                <InfoIcon />
              </span>
            </button>
          </span>{" "}
          <span className={cn("block", headline)}>December 24 to 28</span>
        </h1>
        <ol
          aria-label="This week"
          className="relative mt-4 flex self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
        >
          {week.map(({ letter, day }) => (
            <WeekDay key={day} letter={letter} day={day} />
          ))}
        </ol>
      </section>
      <Button className="w-full">
        <PlusIcon />
        Log period
      </Button>
      <section
        aria-labelledby="today-logging"
        className="flex flex-col gap-3 self-stretch"
      >
        <h2 id="today-logging" className="text-2xl font-black">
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
