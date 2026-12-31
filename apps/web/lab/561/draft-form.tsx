import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { weekdayDate } from "../../src/app/dates.ts";
import { Segments } from "../../src/app/day-choices.tsx";
import { activities, orgasms } from "../../src/app/encounter-answers.ts";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import { ProtectionCard } from "../../src/app/protection-methods.tsx";
import { type Answers, day } from "./encounters.ts";

export function DraftForm({
  answers,
  isRefused = false,
  band,
  children,
}: {
  readonly answers: Answers;
  readonly isRefused?: boolean;
  readonly band?: ReactNode;
  readonly children?: ReactNode;
}) {
  const [{ activity, orgasm, methods }, setAnswers] = useState(answers);
  const onChange = (next: Answers["methods"]) => {
    setAnswers((current) => ({ ...current, methods: next }));
  };
  return (
    <Drawer open disablePointerDismissal>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
      >
        <div className="sticky top-0 z-10 shrink-0 border-b border-border bg-background px-4 pt-1.5 pb-2">
          <div className="flex items-center justify-between">
            <Button
              variant="link"
              size="compact"
              className="-ml-1.5 font-extrabold"
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
              disabled={isRefused}
            >
              Done
            </Button>
          </div>
          <div className="mt-1 pl-2">
            <DrawerTitle>Edit encounter</DrawerTitle>
          </div>
          <div className="mt-0.5 flex min-h-5 items-center justify-between gap-3 px-2 text-sm font-extrabold">
            <span className="text-muted-foreground">
              {weekdayDate(day, "short")}
            </span>

            {isRefused && (
              <span className="flex items-center gap-1.5 text-destructive">
                <RefusedBadge className="size-5 text-xs" />
                Not saved
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
          <section
            aria-label="Details"
            className="@container flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
          >
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-black">Activity</h3>
              <Segments
                name="Activity"
                choices={activities}
                chosen={activity}
                unsaved={undefined}
                className="text-md"
                onChoose={(value) => {
                  setAnswers((current) => ({ ...current, activity: value }));
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-black">Orgasm</h3>
              <Segments
                name="Orgasm"
                choices={orgasms}
                chosen={orgasm}
                unsaved={undefined}
                className="text-md"
                onChoose={(value) => {
                  setAnswers((current) => ({ ...current, orgasm: value }));
                }}
              />
            </div>
          </section>

          <ProtectionCard chosen={methods} onChange={onChange} />
          <p className="mx-4 text-sm leading-[1.4] text-muted-foreground">
            Everything here is optional. To clear an answer, tap it again.
          </p>

          <Button
            variant="link"
            size="compact"
            className="self-center font-black text-destructive underline"
          >
            Delete encounter
          </Button>
        </div>
        {band && (
          <div className="sticky bottom-[calc(-1*max(1.25rem,var(--inset-bottom)))] z-10 mt-auto -mb-[max(1.25rem,var(--inset-bottom))] flex flex-col gap-2 border-t border-border bg-background px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]">
            {band}
          </div>
        )}
        {children}
      </DrawerContent>
    </Drawer>
  );
}
