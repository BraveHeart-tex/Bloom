import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import { CloseIcon } from "#ui/icons";
import { monthDay } from "../../src/app/dates.ts";
import { RefusedBadge, SaveActions } from "../../src/app/period-saving.tsx";
import { BuiltCalendar, BuiltToday } from "../602/built-tab.tsx";
import { DraftMonth } from "./draft-month.tsx";
import type { SheetScene } from "./story.ts";

const fieldNames = { start: "First day", end: "Last day" };
const doNothing = () => undefined;

export function DraftSheet({ scene }: { readonly scene: SheetScene }) {
  const { kind, account, title } = scene;
  const [dates, setDates] = useState({ start: scene.start, end: scene.end });
  const [field, setField] = useState(scene.field);
  const [isFilledIn, setIsFilledIn] = useState(scene.isFilledIn === true);
  const [problem, setProblem] = useState(scene.problem);
  const other = field === "end" ? "start" : "end";
  const { start, end } = dates;
  const otherDate = dates[other];
  const isRefused = problem !== undefined;
  const isOnboarding = kind === "onboarding";
  const hasTiles = kind === "record" || kind === "edit";
  const Behind = kind === "edit" ? BuiltCalendar : BuiltToday;
  const saveName =
    kind === "last-day"
      ? "Save last day"
      : !isOnboarding
        ? "Save period"
        : start
          ? `Save ${monthDay(start)}`
          : "Save";
  return (
    <>
      <Behind account={account} />
      <Drawer open>
        <DrawerContent
          className={cn(
            "px-6 pb-[max(0.5rem,var(--inset-bottom))]",
            isOnboarding ? "gap-4 pt-3" : "gap-4.5 pt-4.5",
          )}
        >
          <div className="flex flex-col gap-1">
            {isOnboarding && (
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold text-muted-foreground">
                  Question 1 of 3
                </p>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label="Close"
                  className="-mr-2"
                >
                  <CloseIcon />
                </Button>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <DrawerTitle>{title}</DrawerTitle>
              {kind === "edit" && (
                <Button
                  variant="link"
                  size="compact"
                  className="-my-1.75 -mr-3.5 font-black text-destructive underline"
                >
                  Delete period
                </Button>
              )}
            </div>
            {!hasTiles && (
              <DrawerDescription className="leading-[1.45] text-muted-foreground">
                {isOnboarding || !start
                  ? "Choose its first day."
                  : `Your period started ${monthDay(start)}.`}
              </DrawerDescription>
            )}
          </div>
          {hasTiles && (
            <div
              role="group"
              aria-label="Period dates"
              className="flex gap-2.5"
            >
              {(["start", "end"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={field === name}
                  className={cn(
                    "flex h-15.5 min-w-0 flex-1 items-center gap-2 rounded-xl border-3 px-3.25 text-left",
                    field !== name
                      ? "border-card-muted bg-card-muted"
                      : isRefused
                        ? "border-destructive bg-card"
                        : "border-ring bg-card",
                  )}
                  onClick={() => {
                    setField(name);
                    setProblem(undefined);
                  }}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-xs font-extrabold text-muted-foreground">
                      {fieldNames[name]}
                    </span>
                    <span className="font-black whitespace-nowrap">
                      {dates[name] ? monthDay(dates[name]) : "Not recorded"}
                    </span>
                  </span>
                  {field === name && isRefused && (
                    <RefusedBadge className="size-4.5 text-xs" />
                  )}
                </button>
              ))}
            </div>
          )}
          <DraftMonth
            key={field}
            today={account.today()}
            periods={scene.recorded ?? []}
            chosen={dates[field]}
            other={
              otherDate && {
                date: otherDate,
                name: fieldNames[other].toLowerCase(),
              }
            }
            joined={
              start && end && (!problem || problem.canRetry)
                ? { start, end }
                : undefined
            }
            isRefused={isRefused}
            onChoose={(date) => {
              setDates({ ...dates, [field]: date });
              setIsFilledIn(false);
              setProblem(undefined);
            }}
          />
          <SaveActions
            name={saveName}
            saving={{
              problem,
              attempt: 0,
              clearProblem: doNothing,
              save: () => Promise.resolve(),
            }}
            isDisabled={isOnboarding && !start}
            cancelName={isOnboarding ? "Skip" : "Cancel"}
            onCancel={doNothing}
          >
            {isOnboarding && (
              <p className="text-sm leading-[1.4] text-muted-foreground">
                Not sure? Skip it. You can add it later in Calendar.
              </p>
            )}
            {hasTiles && (
              <div className="flex min-h-11 items-center gap-2">
                {(!end || isFilledIn) && (
                  <p className="min-w-0 flex-1 text-sm leading-[1.4] text-muted-foreground">
                    {end
                      ? "Last day filled in from your usual period length."
                      : "Leave the last day empty if you don’t know it."}
                  </p>
                )}
                {end && (
                  <Button
                    variant="link"
                    size="compact"
                    className={cn(
                      "font-black underline",
                      isFilledIn ? "-mr-3.5" : "-ml-3.5",
                    )}
                    onClick={() => {
                      setDates({ start, end: undefined });
                      setIsFilledIn(false);
                    }}
                  >
                    Remove last day
                  </Button>
                )}
              </div>
            )}
          </SaveActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
