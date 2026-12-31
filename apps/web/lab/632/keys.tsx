import type { CalendarDate } from "@bloom/domain";
import { formatCalendarDate } from "@bloom/domain";
import { useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { type KeyEntry, PossibleSpottingIcon } from "./marks.tsx";

interface KeyProps {
  readonly entries: readonly KeyEntry[];
}

const datesOf = (days: readonly boolean[]) => {
  const first = days.indexOf(true) + 1;
  const last = days.lastIndexOf(true) + 1;
  if (first === last) return String(first);
  return `${String(first)} ${last - first === 1 ? "and" : "to"} ${String(last)}`;
};

export function KeyLine({ entries }: KeyProps) {
  return (
    <ul
      aria-label="Key"
      className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 self-stretch text-xs font-bold text-muted-foreground"
    >
      {entries.map(({ name, drawing }) => (
        <li key={name} className="flex items-center gap-1.5">
          {drawing}
          {name}
        </li>
      ))}
    </ul>
  );
}

const dated = ["Period may start", "Spotting possible"];

export function KeyFooter({ entries }: KeyProps) {
  return (
    <ul
      aria-label="Key"
      className="mx-2 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3 pb-2 text-xs font-bold text-muted-foreground"
    >
      {entries.map(({ name, drawing, days }) => (
        <li key={name} className="flex items-center gap-1.5">
          {drawing}
          {name}
          {dated.includes(name) && (
            <span className="font-black text-card-foreground">
              {datesOf(days)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function KeyOnRequest({
  entries,
  month,
  startsOpen,
}: KeyProps & {
  readonly month: CalendarDate;
  readonly startsOpen: boolean;
}) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const name = formatCalendarDate(month, { month: "long" });
  const headsUp = entries.find((entry) => entry.name === "Spotting possible");
  return (
    <div className="flex flex-col items-center self-stretch text-center">
      {headsUp && (
        <p className="flex items-center gap-2 text-md font-semibold text-muted-foreground">
          <PossibleSpottingIcon />
          Spotting is possible on {name} {datesOf(headsUp.days)}.
        </p>
      )}
      <Button
        variant="link"
        size="compact"
        className="font-black underline"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        What do the marks mean?
      </Button>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>Marks in {name}</DrawerTitle>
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
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3 pb-2">
            {entries.map((entry) => (
              <li
                key={entry.name}
                className="flex items-center gap-2.5 text-md font-bold"
              >
                <span
                  aria-hidden="true"
                  className="flex w-6 shrink-0 justify-center"
                >
                  {entry.drawing}
                </span>
                {entry.name}
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
