import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HappyIcon, PlusIcon, SymptomsIcon } from "#ui/icons";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { moodFace } from "./draft-day.tsx";
import { TwoDropsIcon } from "./draft-icons.tsx";

const account = accountWith({ today: date("2026-12-22") });

const tiles = [
  {
    label: "Flow",
    icon: <TwoDropsIcon />,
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
    color: `bg-mint text-butter-foreground ${moodFace}`,
  },
];

export function DraftToday() {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center gap-2 self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-16 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <Companion pose="waving" className="size-39" />
        <div className="relative flex flex-col items-center gap-2.5">
          <h1 className="leading-[1.05]">
            <span className="mb-1.5 block text-lg font-extrabold tracking-normal text-muted-foreground">
              Your last period
            </span>{" "}
            <span className="block text-6xl narrow:text-5xl">
              December 1 to 5
            </span>
          </h1>
          <p className="leading-[1.45] text-muted-foreground">5 days</p>
        </div>
      </section>
      <Button className="relative -mt-7 self-stretch">
        <PlusIcon />
        Record period
      </Button>
      <section
        aria-labelledby="today-logging"
        className="mt-4 flex flex-col gap-3 self-stretch"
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
