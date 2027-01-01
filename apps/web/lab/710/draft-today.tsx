import { webRoutes } from "@bloom/contracts/web-routes";
import { useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";
import { MoreEstimates } from "./parts.tsx";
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
  const { today, start, end, expectedPeriod, rows } = scene;
  const press = (name: string) => {
    setAsked(name);
    setIsOpen(true);
  };
  const answer = rows?.find(({ name }) => name === asked)?.answer;
  const account = accountWith({
    today,
    periods: [end ? { start, end } : { start }],
    expectedPeriod,
  });
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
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
          {answer?.result && (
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
            {answer?.text.map((text) => (
              <p key={text}>{wholeDates(text)}</p>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </ShellFrame>
  );
}
