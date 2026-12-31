import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HappyIcon, MediumFlowIcon, SymptomsIcon } from "#ui/icons";
import { ShellFrame } from "../shell-frame.tsx";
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

export function TodayDates() {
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
      </section>
      <Button className="w-full">Change last day</Button>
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
