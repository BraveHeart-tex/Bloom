import { webRoutes } from "@bloom/contracts/web-routes";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { PlusIcon } from "#ui/icons";
import { linkClassName } from "../../src/app/class-names.ts";
import { explanationOf } from "../../src/app/estimate-copy.ts";
import { ExpectedPeriod } from "../../src/app/expected-period.tsx";
import { LogToday } from "../685/parts.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";
import { ExpectedDate, how, MoreEstimates } from "./parts.tsx";
import type { Scene } from "./story.ts";

const none: readonly string[] = [];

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
  const { today, start, end, expectedPeriod, late, rows } = scene;
  const press = (name: string) => {
    setAsked(name);
    setIsOpen(true);
  };
  const answer = rows?.find(({ name }) => name === asked)?.answer ?? {
    text: explanationOf(expectedPeriod.basis),
  };
  const isAsking = late && !scene.isAnswered;
  const account = accountWith({
    today,
    periods: [end ? { start, end } : { start }],
    expectedPeriod,
  });
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      {end && !late ? (
        <TodayTab account={account} />
      ) : (
        <>
          <section className="relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] pb-6 text-center">
            <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
            <Companion
              pose={late ? "hugging" : "waving"}
              className="size-37.5"
            />
            {late ? (
              <>
                <h1 className="relative mb-2 text-6xl text-balance narrow:text-5xl">
                  {late.headline}
                </h1>
                <ExpectedDate
                  date={late.date}
                  onExplain={() => {
                    press(how);
                  }}
                />
              </>
            ) : (
              <div className="relative self-stretch">
                <ExpectedPeriod
                  today={today}
                  expectedPeriod={{
                    kind: "available",
                    estimate: expectedPeriod,
                    basis: expectedPeriod.basis,
                    provenance: {
                      policyId: "test-policy-expected-period",
                      policyVersion: 1,
                      referenceDate: today,
                      inputDataRevision: 1,
                    },
                  }}
                />
              </div>
            )}
          </section>
          <section
            aria-labelledby={isAsking ? "check-in" : undefined}
            className="flex flex-col gap-2.5 self-stretch"
          >
            {isAsking && (
              <h2 id="check-in" className="mb-0.5 text-2xl font-black">
                Has your period started?
              </h2>
            )}
            <Button className="w-full">
              <PlusIcon />
              Log period
            </Button>
            {isAsking && (
              <>
                <Button variant="secondary" className="w-full">
                  Not yet
                </Button>
                <p className="text-center text-sm font-bold text-muted-foreground">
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
            {scene.isVeryLate && (
              <Link
                className={`${linkClassName} self-center underline`}
                to={webRoutes.calendar}
              >
                Forgot to log one? Add it in Calendar
              </Link>
            )}
          </section>
          <LogToday />
        </>
      )}
      {rows && <MoreEstimates rows={rows} onOpen={press} />}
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
