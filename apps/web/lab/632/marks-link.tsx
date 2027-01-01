import type { CalendarDate } from "@bloom/domain";
import { formatCalendarDate } from "@bloom/domain";
import { useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import type { NamedMark } from "../../src/app/marks-link.tsx";

export function MarksLink({
  shown,
  marks,
}: {
  readonly shown: CalendarDate;
  readonly marks: readonly NamedMark[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const link = useRef<HTMLButtonElement>(null);
  if (marks.length === 0) return null;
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
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3 pb-2">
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
        </DrawerContent>
      </Drawer>
    </>
  );
}
