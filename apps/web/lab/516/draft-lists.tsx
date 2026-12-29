import { useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { DraftCalendar } from "./draft-calendar.tsx";
import { NotMarked, StretchRow } from "./draft-parts.tsx";
import { after, before, between, type Stretch } from "./stretches.ts";

function useMarks(initial: readonly Stretch[]) {
  const [marked, setMarked] = useState(initial);
  return {
    marked,
    toggle: (stretch: Stretch) => {
      setMarked(
        marked.includes(stretch)
          ? marked.filter((other) => other !== stretch)
          : [...marked, stretch],
      );
    },
  };
}

const explanation =
  "Mark a time as incomplete if a period is missing and you don’t know its dates. Bloom won’t count it as one cycle.";

export function MonthCard({
  month,
  shown,
  marked: initial = [],
  failed,
}: {
  readonly month: string;
  readonly shown: readonly Stretch[];
  readonly marked?: readonly Stretch[];
  readonly failed?: Stretch;
}) {
  const { marked, toggle } = useMarks(initial);
  return (
    <DraftCalendar
      month={month}
      marked={marked}
      belowMonth={
        <section
          aria-labelledby="draft-missing"
          className="-mx-2.5 flex flex-col gap-1 self-stretch rounded-2xl bg-card px-4.5 pt-4 pb-2 text-card-foreground shadow-card"
        >
          <h2 id="draft-missing" className="text-md font-black">
            Is a period missing?
          </h2>
          {failed ? (
            <div className="pt-1.5">
              <NotMarked stretch={failed} />
            </div>
          ) : (
            <p className="text-sm leading-[1.4] text-muted-foreground">
              {explanation}
            </p>
          )}
          <div className="divide-y divide-border">
            {shown.map((stretch) => (
              <StretchRow
                key={stretch.name}
                stretch={stretch}
                isMarked={marked.includes(stretch)}
                onToggle={() => {
                  toggle(stretch);
                }}
              />
            ))}
          </div>
        </section>
      }
    />
  );
}

export function MissingAction() {
  return (
    <Button variant="secondary" className="min-h-12 self-stretch text-lg">
      Missing a period?
    </Button>
  );
}

const history = [
  after,
  "December 1 to 5",
  between,
  "October 2 to 6",
  before,
] as const;

export function HistorySheet({
  marked: initial = [],
  failed,
}: {
  readonly marked?: readonly Stretch[];
  readonly failed?: Stretch;
}) {
  const { marked, toggle } = useMarks(initial);
  return (
    <DraftCalendar
      month="2026-12"
      marked={marked}
      belowMonth={<MissingAction />}
    >
      <Drawer open disablePointerDismissal>
        <DrawerContent
          size="full"
          className="pb-[max(1.25rem,var(--inset-bottom))]"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border pt-3.5 pr-4 pb-4 pl-6">
            <DrawerTitle>Missing periods</DrawerTitle>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
            >
              Done
            </Button>
          </div>
          <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
            <p className="px-1 leading-[1.45] text-muted-foreground">
              {explanation}
            </p>
            <ul className="divide-y divide-border rounded-2xl bg-card px-4 text-card-foreground shadow-card">
              {history.map((entry) =>
                typeof entry === "string" ? (
                  <li key={entry} className="flex min-h-14 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-5 w-7.5 rounded-full bg-primary"
                    />
                    <span className="font-extrabold">{entry}</span>
                    <span className="sr-only">, period</span>
                  </li>
                ) : (
                  <li key={entry.name}>
                    <StretchRow
                      stretch={entry}
                      isMarked={marked.includes(entry)}
                      onToggle={() => {
                        toggle(entry);
                      }}
                    />
                  </li>
                ),
              )}
            </ul>
          </div>
          {failed && (
            <div className="mt-auto border-t border-border px-5 pt-3">
              <NotMarked stretch={failed} />
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </DraftCalendar>
  );
}
