import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  ChevronIcon,
  CyclePhaseIcon,
  FertileWindowIcon,
  OvulationIcon,
} from "#ui/icons";
import {
  type MoreEstimate,
  moreEstimatesOf,
  type SecondaryForecast,
} from "./estimate-copy.ts";

const rowIcons: Record<
  MoreEstimate["name"],
  { readonly color: string; readonly icon: ReactNode }
> = {
  "Cycle phase": {
    color: "bg-lilac text-lilac-foreground",
    icon: <CyclePhaseIcon />,
  },
  Ovulation: {
    color: "bg-butter text-butter-foreground",
    icon: <OvulationIcon />,
  },
  "Fertile window": {
    color: "bg-mint text-mint-foreground",
    icon: <FertileWindowIcon />,
  },
};

export function MoreEstimates({
  forecast,
  cycleLength,
  today,
}: {
  readonly forecast: SecondaryForecast;
  readonly cycleLength: number;
  readonly today: CalendarDate;
}) {
  const opener = useRef<HTMLButtonElement>(null);
  const [asked, setAsked] = useState<MoreEstimate["name"]>();
  const [isOpen, setIsOpen] = useState(false);
  const rows = moreEstimatesOf(forecast, cycleLength, today);
  const answer = rows.find(({ name }) => name === asked);
  if (rows.length === 0) return null;
  return (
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
              onClick={({ currentTarget }) => {
                opener.current = currentTarget;
                setAsked(name);
                setIsOpen(true);
              }}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-sm",
                  rowIcons[name].color,
                )}
              >
                {rowIcons[name].icon}
              </span>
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
      {rows.some(({ result }) => result) && (
        <p className="mx-1 text-sm font-bold text-muted-foreground">
          Don’t use these to prevent pregnancy.
        </p>
      )}
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent
          finalFocus={opener}
          className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
        >
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>{asked}</DrawerTitle>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
              onClick={() => {
                setIsOpen(false);
              }}
            >
              Done
            </Button>
          </div>
          {answer?.result && (
            <div className="flex flex-col gap-1 rounded-xl bg-card-muted px-4 py-3.5">
              <p className="text-xl leading-[1.3] font-black text-balance">
                {answer.result}
              </p>
              {answer.detail && (
                <p className="leading-[1.4] font-bold text-balance text-muted-foreground">
                  {answer.detail}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3 leading-[1.45]">
            {answer?.text.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
