import { webRoutes } from "@bloom/contracts/web-routes";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Companion, type CompanionPose } from "#ui/companion";
import { HappyIcon, MediumFlowIcon, SymptomsIcon } from "#ui/icons";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { period } from "./parts.tsx";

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
  { label: "Mood", icon: <HappyIcon />, color: "bg-mint text-mint-foreground" },
];

export function DraftToday({
  today,
  pose,
  focal,
  children,
}: {
  readonly today: CalendarDate;
  readonly pose: CompanionPose;
  readonly focal: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <ShellFrame
      account={accountWith({ today, periods: [period] })}
      path={webRoutes.today}
    >
      <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-6 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <Companion pose={pose} className="size-37.5" />
        {focal}
      </section>
      {children}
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

export function Headline({
  above,
  action,
  children,
}: {
  readonly above: string;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <h1 className="relative leading-[1.05]">
      <span className="mb-1.5 flex items-center justify-center text-lg font-extrabold tracking-normal text-muted-foreground">
        {above}
        {action}
      </span>{" "}
      <span className="block text-6xl narrow:text-5xl">{children}</span>
    </h1>
  );
}
