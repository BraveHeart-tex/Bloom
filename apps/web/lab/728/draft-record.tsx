import type { Period } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { monthDay } from "../../src/app/dates.ts";
import { SaveActions } from "../../src/app/period-saving.tsx";
import { BuiltToday } from "../602/built-tab.tsx";
import { DraftMonth, type Look } from "./draft-month.tsx";
import type { RecordScene } from "./story.ts";

const fieldNames = { start: "First day", end: "Last day" };
const doNothing = () => undefined;
const unsaved = {
  problem: undefined,
  attempt: 0,
  clearProblem: doNothing,
  save: () => Promise.resolve(),
};

export function DraftRecord({
  look,
  scene: { account, dates: opened, field: openedOn },
}: {
  readonly look: Look;
  readonly scene: RecordScene;
}) {
  const [dates, setDates] = useState<Period>(opened);
  const [field, setField] = useState(openedOn);
  const other = field === "end" ? "start" : "end";
  const otherDate = dates[other];
  return (
    <>
      <BuiltToday account={account} />
      <Drawer open>
        <DrawerContent className="gap-4.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]">
          <DrawerTitle>Record period</DrawerTitle>
          <div role="group" aria-label="Period dates" className="flex gap-2.5">
            {(["start", "end"] as const).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={field === name}
                className={cn(
                  "flex h-15.5 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-xl border-3 px-3.25 text-left",
                  field === name
                    ? "border-ring bg-card"
                    : "border-card-muted bg-card-muted",
                )}
                onClick={() => {
                  setField(name);
                }}
              >
                <span className="text-xs font-extrabold text-muted-foreground">
                  {fieldNames[name]}
                </span>
                <span className="font-black whitespace-nowrap">
                  {dates[name] ? monthDay(dates[name]) : "Not recorded"}
                </span>
              </button>
            ))}
          </div>
          <DraftMonth
            key={field}
            look={look}
            today={account.today()}
            chosen={dates[field]}
            other={
              otherDate && {
                date: otherDate,
                name: fieldNames[other].toLowerCase(),
              }
            }
            joined={dates}
            isRefused={false}
            onChoose={(date) => {
              setDates({ ...dates, [field]: date });
            }}
          />
          <SaveActions name="Save period" saving={unsaved} onCancel={doNothing}>
            <div className="flex min-h-11 items-center">
              <Button
                variant="link"
                size="compact"
                className="-ml-3.5 font-black underline"
                onClick={() => {
                  setDates({ start: dates.start });
                }}
              >
                Remove last day
              </Button>
            </div>
          </SaveActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
