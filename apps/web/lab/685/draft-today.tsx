import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { ChevronIcon, PlusIcon } from "#ui/icons";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { useTaps } from "../use-taps.ts";
import {
  InfoButton,
  LogToday,
  RowIcon,
  weekFrom,
  WeekStrip,
} from "./parts.tsx";
import type { Scene } from "./story.ts";

const none: readonly string[] = [];
const how = "How this is estimated";

const wholeDates = (text: string) =>
  text.replaceAll(/([A-Z][a-z]+) (\d+)/g, "$1\u00a0$2");

export function DraftToday({
  scene,
  taps = none,
}: {
  readonly scene: Scene;
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  const [asked, setAsked] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const { today, start, end, may, isPassed = false, rows } = scene;
  const press = (name: string) => {
    setAsked(name);
    setIsOpen(true);
  };
  const row = rows?.find(({ name }) => name === asked);
  const answer = row?.answer ?? scene.explanation;
  const isStacked = rows?.some(({ value }) => value.startsWith("Was"));
  const hasWeek = !isPassed && weekFrom(today).some((day) => day >= may.from);
  const estimates = rows && (
    <section
      aria-labelledby="more-estimates"
      className="flex flex-col gap-3 self-stretch"
    >
      <h2 id="more-estimates" className="text-2xl font-black">
        More estimates
      </h2>
      <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
        {rows.map((row) => (
          <li key={row.name}>
            <button
              type="button"
              onClick={() => {
                press(row.name);
              }}
              className="flex min-h-14.5 w-full items-center gap-3 py-2 pr-3 pl-3.5 text-left"
            >
              <RowIcon name={row.name} />
              <span
                className={cn(
                  "flex flex-1 gap-x-2",
                  isStacked
                    ? "flex-col"
                    : "flex-wrap items-baseline justify-between",
                )}
              >
                <span className="font-bold">{row.name}</span>{" "}
                <span className="text-md font-bold text-muted-foreground">
                  {row.value}
                </span>
              </span>
              <span className="text-muted-foreground">
                <ChevronIcon />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mx-1 text-sm font-bold text-muted-foreground">
        Don’t use these to prevent pregnancy.
      </p>
    </section>
  );
  return (
    <ShellFrame
      account={accountWith({
        today,
        periods: [end ? { start, end } : { start }],
      })}
      path={webRoutes.today}
    >
      <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-6 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <Companion
          pose={isPassed ? "thinking" : "waving"}
          className="size-37.5"
        />
        <h1 className="relative leading-[1.05]">
          <span className="mb-1.5 flex items-center justify-center text-lg font-extrabold tracking-normal text-muted-foreground">
            {isPassed
              ? `Your estimate was ${scene.words}`
              : `Your period may start${scene.isOneDay ? " around" : ""}`}
            {!isPassed && (
              <InfoButton
                onPress={() => {
                  press(how);
                }}
              />
            )}
          </span>{" "}
          <span className="block text-6xl narrow:text-5xl">
            {isPassed ? "Has your period started?" : scene.words}
          </span>
        </h1>
        {hasWeek && <WeekStrip today={today} may={may} />}
      </section>
      <div className="flex flex-col items-center gap-2.5 self-stretch">
        <Button className="w-full">
          <PlusIcon />
          Log period
        </Button>
        {isPassed && (
          <>
            <Button variant="secondary" className="w-full">
              Not yet
            </Button>
            <p className="text-sm font-bold text-muted-foreground">
              Not yet keeps your history as it is.
            </p>
          </>
        )}
        {!end && (
          <Button variant="ghost" className="min-h-12 w-full">
            <PlusIcon />
            Add last day
          </Button>
        )}
      </div>
      <LogToday />
      {estimates}
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>{asked}</DrawerTitle>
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
          {answer.result && (
            <div className="flex flex-col gap-1 rounded-xl bg-card-muted px-4 py-3.5">
              <p className="text-xl leading-[1.3] font-black text-balance">
                {wholeDates(answer.result)}
              </p>
              {answer.detail && (
                <p className="leading-[1.4] font-bold text-balance text-muted-foreground">
                  {wholeDates(answer.detail)}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3 leading-[1.45]">
            {answer.text.map((text) => (
              <p key={text}>{wholeDates(text)}</p>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </ShellFrame>
  );
}
