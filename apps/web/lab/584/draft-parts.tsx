import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { BackIcon, ChevronIcon } from "#ui/icons";

export function Sheet({
  title,
  isOpen,
  onClose,
  children,
}: {
  readonly title: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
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
        <div className="flex flex-col gap-3 px-4.5 pt-1">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}

export function ByYear({
  years,
  shownAtFirst = 0,
  noteOf,
  children,
}: {
  readonly years: readonly string[];
  readonly shownAtFirst?: number;
  readonly noteOf?: (year: string) => string;
  readonly children: (year: string) => ReactNode;
}) {
  const [shown, setShown] = useState(shownAtFirst);
  const year = years[shown] ?? "";
  const turns = [
    { name: "Previous year", to: shown + 1, Icon: BackIcon },
    { name: "Next year", to: shown - 1, Icon: ChevronIcon },
  ];
  return (
    <>
      <div className="flex min-h-11 items-center pl-1.5">
        <p role="status" className="flex flex-1 items-baseline gap-2">
          <span className="text-2xl font-black">{year}</span>
          {noteOf && (
            <span className="text-sm font-bold text-muted-foreground">
              {noteOf(year)}
            </span>
          )}
        </p>
        {years.length > 1 &&
          turns.map(({ name, to, Icon }) => (
            <Button
              key={name}
              variant="ghost"
              size="icon"
              aria-label={name}
              disabled={years[to] === undefined}
              className="disabled:bg-transparent disabled:opacity-35"
              onClick={() => {
                setShown(to);
              }}
            >
              <Icon />
            </Button>
          ))}
      </div>
      {children(year)}
    </>
  );
}

export function Card({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn("rounded-2xl bg-card shadow-card", className)}>
      {children}
    </div>
  );
}
