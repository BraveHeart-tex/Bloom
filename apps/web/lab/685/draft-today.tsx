import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { Drawer } from "#ui/drawer";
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
import type { Row, Scene } from "./story.ts";

const none: readonly string[] = [];
const how = "How this is estimated";

export interface Look {
  readonly opens: "sheet" | "in place";
  readonly estimatesFirst?: boolean;
  readonly lastDay: "button" | "card" | "link";
  readonly Opened: (props: {
    readonly scene: Scene;
    readonly row?: Row | undefined;
    readonly onClose: () => void;
  }) => ReactNode;
}

export function DraftToday({
  scene,
  look,
  taps = none,
}: {
  readonly scene: Scene;
  readonly look: Look;
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  const [asked, setAsked] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const { today, start, end, may, isPassed = false, rows } = scene;
  const { Opened } = look;
  const isInPlace = look.opens === "in place";
  const press = (name: string) => {
    setIsOpen(asked !== name || !isOpen);
    setAsked(name);
  };
  const close = () => {
    setIsOpen(false);
  };
  const isExplained = isInPlace && isOpen && asked === how;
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
        {rows.map((row) => {
          const isRowOpen = isInPlace && isOpen && asked === row.name;
          return (
            <li key={row.name}>
              <button
                type="button"
                aria-expanded={isInPlace ? isRowOpen : undefined}
                onClick={() => {
                  press(row.name);
                }}
                className="flex min-h-14.5 w-full items-center gap-3 py-2 pr-3 pl-3.5 text-left"
              >
                <RowIcon name={row.name} />
                <span
                  className={cn(
                    "flex flex-1 gap-x-2",
                    isPassed
                      ? "flex-col"
                      : "flex-wrap items-baseline justify-between",
                  )}
                >
                  <span className="font-bold">{row.name}</span>{" "}
                  <span className="text-md font-bold text-muted-foreground">
                    {row.value}
                  </span>
                </span>
                <span
                  className={cn(
                    "text-muted-foreground",
                    isRowOpen && "rotate-90",
                  )}
                >
                  <ChevronIcon />
                </span>
              </button>
              {isRowOpen && <Opened scene={scene} row={row} onClose={close} />}
            </li>
          );
        })}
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
                {...(isInPlace && { isOpen: isExplained })}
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
        {isExplained && <Opened scene={scene} onClose={close} />}
        {hasWeek && <WeekStrip today={today} may={may} />}
        {!end && look.lastDay === "link" && (
          <p className="relative mt-2 flex flex-wrap items-center justify-center text-md text-muted-foreground">
            Last day not recorded yet.
            <Button
              variant="link"
              size="compact"
              className="-my-1 px-2 font-black underline"
            >
              Add last day
            </Button>
          </p>
        )}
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
        {!end && look.lastDay === "button" && (
          <Button variant="ghost" className="min-h-12 w-full">
            <PlusIcon />
            Add last day
          </Button>
        )}
        {!end && look.lastDay === "card" && (
          <div className="flex min-h-14.5 items-center justify-between gap-3 self-stretch rounded-2xl bg-card py-2 pr-2 pl-4 shadow-card">
            <span className="text-md font-bold">
              Last day not recorded yet.
            </span>
            <Button variant="secondary" size="compact">
              Add last day
            </Button>
          </div>
        )}
      </div>
      {look.estimatesFirst && estimates}
      <LogToday />
      {!look.estimatesFirst && estimates}
      {!isInPlace && (
        <Drawer open={isOpen} onOpenChange={setIsOpen}>
          <Opened
            scene={scene}
            row={rows?.find(({ name }) => name === asked)}
            onClose={close}
          />
        </Drawer>
      )}
    </ShellFrame>
  );
}
