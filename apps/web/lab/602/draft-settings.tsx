import { type ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "#ui/button";
import { CalendarIcon, CheckIcon, ChevronIcon } from "#ui/icons";
import { FloatingAlert } from "../../src/app/floating-alert.tsx";
import { SettingsOn } from "../561/S-Settings-2-on.tsx";
import { Actions, type Problem, Sheet, TextAction } from "./draft-sheet.tsx";
import { Step } from "./draft-stepper.tsx";

const note =
  "Fills in the last day when you record a period. You can change it before saving.";

const notSaved: Problem = {
  title: "Not saved",
  detail: "5 days is still chosen. Try again.",
  canRetry: true,
};

const inDays = (length: number | undefined) =>
  length === undefined
    ? "Not set"
    : `${String(length)} ${length === 1 ? "day" : "days"}`;

function WithGroup({
  group,
  children,
}: {
  readonly group: ReactNode;
  readonly children?: ReactNode;
}) {
  const [main, setMain] = useState<Element | null>(null);
  return (
    <>
      <div
        className="contents"
        ref={(page) => {
          setMain(page?.querySelector("main") ?? null);
        }}
      >
        <SettingsOn />
      </div>
      {main && createPortal(group, main)}
      {children}
    </>
  );
}

function LengthGroup({ children }: { readonly children: ReactNode }) {
  return (
    <section
      className="-order-1 flex flex-col gap-1.5"
      aria-labelledby="period-group"
    >
      <h2
        className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
        id="period-group"
      >
        Period
      </h2>
      {children}
      <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
        {note}
      </p>
    </section>
  );
}

const square = (
  <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-secondary text-secondary-foreground [&_svg]:size-5">
    <CalendarIcon />
  </span>
);

export function LengthRow({
  length,
  children,
}: {
  readonly length?: number;
  readonly children?: ReactNode;
}) {
  return (
    <WithGroup
      group={
        <LengthGroup>
          <button
            type="button"
            className="flex min-h-13 items-center gap-3 rounded-xl bg-card pr-3.5 pl-3 text-left font-bold shadow-card"
          >
            {square}
            <span className="flex-1">Usual period length</span>
            <span className="text-md text-muted-foreground">
              {inDays(length)}
            </span>
            <span className="text-muted-foreground">
              <ChevronIcon />
            </span>
          </button>
        </LengthGroup>
      }
    >
      {children}
    </WithGroup>
  );
}

const sheetLine = "Bloom fills in the last day with it.";

export function NumberSheet({
  chosen,
  isFailed = false,
}: {
  readonly chosen: number;
  readonly isFailed?: boolean;
}) {
  return (
    <LengthRow>
      <Sheet title="Usual period length" line={sheetLine}>
        <div
          role="group"
          aria-label="Days"
          className="-mx-2 grid grid-cols-7 gap-y-2"
        >
          {Array.from({ length: 14 }, (_, index) => index + 1).map((days) => (
            <NumberChoice
              key={days}
              days={days}
              isChosen={days === chosen}
              isFailed={isFailed}
            />
          ))}
        </div>
        <Actions name="Save length" problem={isFailed ? notSaved : undefined} />
      </Sheet>
    </LengthRow>
  );
}

function NumberChoice({
  days,
  isChosen,
  isFailed,
}: {
  readonly days: number;
  readonly isChosen: boolean;
  readonly isFailed: boolean;
}) {
  const ring = isFailed ? "border-destructive" : "border-ring";
  const badge = isFailed ? "bg-destructive" : "bg-ring";
  return (
    <button
      type="button"
      aria-label={inDays(days)}
      aria-pressed={isChosen}
      className={`relative h-12 min-w-11 text-lg ${isChosen ? "font-black" : "font-extrabold"}`}
    >
      <span
        className={`absolute top-0.5 left-1/2 size-11 -translate-x-1/2 rounded-full ${isChosen ? `border-3 bg-card ${ring}` : "bg-card-muted"}`}
      />
      {isChosen && (
        <span
          className={`absolute -top-0.5 right-0 z-10 flex size-4.5 items-center justify-center rounded-full text-xs font-black text-card ${badge}`}
        >
          {isFailed ? "!" : <CheckIcon />}
        </span>
      )}
      <span className="relative">{days}</span>
    </button>
  );
}

export function StepperSheet({
  isFailed = false,
}: {
  readonly isFailed?: boolean;
}) {
  return (
    <LengthRow>
      <Sheet title="Usual period length" line={sheetLine}>
        <div
          role="group"
          aria-label="Days"
          className={`flex items-center gap-2 rounded-xl border-3 bg-card-muted px-4 py-5 ${isFailed ? "border-destructive" : "border-card-muted"}`}
        >
          <Step name="One day less" />
          <p className="flex-1 text-center text-5xl font-black">5 days</p>
          <Step name="One day more" isMore />
        </div>
        <Actions name="Save length" problem={isFailed ? notSaved : undefined} />
      </Sheet>
    </LengthRow>
  );
}

export function InPlace({
  length,
  isFailed = false,
}: {
  readonly length?: number;
  readonly isFailed?: boolean;
}) {
  return (
    <WithGroup
      group={
        <>
          {isFailed && (
            <FloatingAlert className="top-[calc(var(--header-gap)+0.25rem)] -order-2 mx-0!">
              <div className="min-w-0 flex-1 leading-[1.3]">
                <p className="font-extrabold">Not saved</p>
                <p className="text-sm font-semibold text-muted-foreground">
                  Usual period length is still not set.
                </p>
              </div>
              <Button size="compact" className="px-5 font-black shadow-none">
                Retry
              </Button>
            </FloatingAlert>
          )}
          <LengthGroup>
            <div className="flex flex-col rounded-xl bg-card px-3 py-2 shadow-card">
              <div className="flex min-h-11 items-center gap-3 font-bold">
                {square}
                <span className="flex-1">Usual period length</span>
                {length !== undefined && (
                  <TextAction className="-mr-3">Clear</TextAction>
                )}
              </div>
              <div
                role="group"
                aria-label="Days"
                className="mt-1 flex items-center border-t border-border pt-2"
              >
                <Step name="One day less" isDisabled={length === undefined} />
                <p className="flex-1 text-center text-xl font-black">
                  {inDays(length)}
                </p>
                <Step name="One day more" isMore />
              </div>
            </div>
          </LengthGroup>
        </>
      }
    />
  );
}
