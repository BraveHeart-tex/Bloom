import type { CalendarDate } from "@bloom/domain";
import { formatCalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { IntimacyIcon, LoggedIcon, SpottingIcon } from "#ui/icons";
import { gapOutline } from "./gap-swatch.tsx";

export interface NamedMark {
  readonly name: string;
  readonly drawing: ReactNode;
}

export const recordedStrip = "border border-primary bg-accent-pressed";
export const aheadStrip = "border border-primary bg-card";
export const expectedStrip = "border border-dashed border-primary";
export const fertileBand =
  "border border-dashed border-lilac-foreground bg-lilac/50";
export const lateStrip = "border border-dashed border-past-estimate";

export const OvulationEgg = ({ className }: { readonly className: string }) => (
  <span
    aria-hidden="true"
    data-egg="behind"
    className={cn(
      "-rotate-35 rounded-egg border-2 border-lilac-foreground bg-lilac",
      className,
    )}
  />
);

const swatch = "h-4 w-6 rounded-full";

export const calendarMarks = {
  period: {
    name: "Period",
    drawing: <span className={cn(swatch, recordedStrip)} />,
  },
  ahead: {
    name: "Days ahead",
    drawing: <span className={cn(swatch, aheadStrip)} />,
  },
  incomplete: {
    name: "Incomplete",
    drawing: <span className={cn(swatch, gapOutline)} />,
  },
  expected: {
    name: "Expected period",
    drawing: <span className={cn(swatch, expectedStrip)} />,
  },
  late: {
    name: "Late period",
    drawing: <span className={cn(swatch, lateStrip)} />,
  },
  ovulation: {
    name: "Ovulation",
    drawing: <OvulationEgg className="h-4.5 w-6" />,
  },
  fertile: {
    name: "Fertile window",
    drawing: <span className={cn(swatch, fertileBand)} />,
  },
  spotting: { name: "Spotting", drawing: <SpottingIcon /> },
  logged: { name: "Logged", drawing: <LoggedIcon /> },
  intimacy: { name: "Intimacy", drawing: <IntimacyIcon /> },
} satisfies Record<string, NamedMark>;

export function MarksLink({
  shown,
  groups,
}: {
  readonly shown: CalendarDate;
  readonly groups: readonly {
    readonly title: string;
    readonly marks: readonly NamedMark[];
  }[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const link = useRef<HTMLButtonElement>(null);
  const named = groups.filter(({ marks }) => marks.length > 0);
  if (named.length === 0) return null;
  return (
    <>
      <Button
        ref={link}
        variant="link"
        size="compact"
        className="self-center font-black underline"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        What do the marks mean?
      </Button>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent
          finalFocus={link}
          className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
        >
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>
              Marks in {formatCalendarDate(shown, { month: "long" })}
            </DrawerTitle>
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
          {named.map(({ title, marks }) => (
            <section key={title} className="flex flex-col gap-2.5 pb-2">
              <h3 className="text-sm font-extrabold text-muted-foreground">
                {title}
              </h3>
              <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
                {marks.map(({ name, drawing }) => (
                  <li
                    key={name}
                    className="flex items-center gap-2.5 text-md font-bold"
                  >
                    <span
                      aria-hidden="true"
                      className="flex w-6 shrink-0 justify-center"
                    >
                      {drawing}
                    </span>
                    {name}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </DrawerContent>
      </Drawer>
    </>
  );
}
