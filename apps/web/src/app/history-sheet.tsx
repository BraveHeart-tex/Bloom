import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { BackIcon, ChevronIcon } from "#ui/icons";

interface ByYearProps {
  readonly years: readonly string[];
  readonly noteOf?: (year: string) => string;
  readonly children: (year: string) => ReactNode;
}

export function HistorySheet({
  title,
  isOpen,
  onClose,
  ...byYear
}: ByYearProps & {
  readonly title: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onClose}>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 rounded-t-3xl bg-background pt-3.5 pr-4 pb-1 pl-6">
          <DrawerTitle>{title}</DrawerTitle>
          <Button
            variant="secondary"
            size="compact"
            className="px-5 font-black"
            onClick={onClose}
          >
            Done
          </Button>
        </div>
        <div className="flex flex-col gap-3 px-4.5 pt-1">
          <ByYear {...byYear} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function ByYear({ years, noteOf, children }: ByYearProps) {
  const [chosen, setChosen] = useState(years[0]);
  const shown = Math.max(
    0,
    years.findIndex((year) => year === chosen),
  );
  const year = years[shown];
  const turns = [
    { name: "Previous year", to: years[shown + 1], Icon: BackIcon },
    { name: "Next year", to: years[shown - 1], Icon: ChevronIcon },
  ];
  return (
    <>
      <div className="flex min-h-11 items-center pl-1.5">
        <p role="status" className="flex flex-1 items-baseline gap-2">
          <span className="text-2xl font-black">{year}</span>
          {noteOf && year !== undefined && (
            <>
              {" "}
              <span className="text-sm font-bold text-muted-foreground">
                {noteOf(year)}
              </span>
            </>
          )}
        </p>
        {years.length > 1 &&
          turns.map(({ name, to, Icon }) => (
            <Button
              key={name}
              variant="ghost"
              size="icon"
              aria-label={name}
              disabled={to === undefined}
              focusableWhenDisabled
              className="data-disabled:pointer-events-none data-disabled:text-muted-foreground data-disabled:opacity-35"
              onClick={() => {
                setChosen(to);
              }}
            >
              <Icon />
            </Button>
          ))}
      </div>
      {year !== undefined && children(year)}
    </>
  );
}
