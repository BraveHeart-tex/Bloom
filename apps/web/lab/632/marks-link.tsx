import type { CalendarDate } from "@bloom/domain";
import { formatCalendarDate } from "@bloom/domain";
import { useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import type { KeyEntry } from "./marks.tsx";

export function MarksLink({
  entries,
  month,
  startsOpen,
}: {
  readonly entries: readonly KeyEntry[];
  readonly month: CalendarDate;
  readonly startsOpen: boolean;
}) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const name = formatCalendarDate(month, { month: "long" });
  return (
    <>
      <Button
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
    </>
  );
}
