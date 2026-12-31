import type { CalendarDate, SexualEncounter } from "@bloom/domain";
import { type RefObject, useMemo, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent } from "#ui/drawer";
import { HeartIcon, PlusIcon } from "#ui/icons";
import type { AccountSession, DayEncounters } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { activities, orgasms } from "./encounter-answers.ts";
import { EncounterForm } from "./encounter-form.tsx";
import { methodDrawings } from "./method-drawings.tsx";
import { type Observe, useProjection } from "./use-projection.ts";

export function Encounters({
  account,
  day,
  focusAfterForm,
  onOpen,
  onSaved,
}: {
  readonly account: AccountSession;
  readonly day: CalendarDate;
  readonly focusAfterForm: RefObject<HTMLElement | null>;
  readonly onOpen: () => void;
  readonly onSaved: () => void;
}) {
  const { observeEncounters } = account;
  const observe = useMemo(
    (): Observe<DayEncounters> => (listener) =>
      observeEncounters(day, listener),
    [observeEncounters, day],
  );
  const seen = useProjection(observe);
  const [isOpen, setIsOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const isSavingRef = useRef(false);
  const add = useRef<HTMLButtonElement>(null);
  if (isOpen && seen.kind === "read" && !seen.value.enabled) setIsOpen(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
  };
  return (
    <>
      {seen.kind === "read" && seen.value.enabled && (
        <section
          aria-labelledby="sexual-activity"
          className="flex scroll-mb-5 flex-col gap-2 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
        >
          <h3 id="sexual-activity" className="text-xl leading-5.5 font-black">
            Sexual activity
          </h3>
          {seen.value.encounters.length > 0 && (
            <ul className="divide-y divide-border">
              {seen.value.encounters.map((encounter) => (
                <EncounterRow key={encounter.id} {...encounter} />
              ))}
            </ul>
          )}
          <Button
            ref={add}
            variant="secondary"
            size="compact"
            className="mt-1.5 gap-1.5 font-black"
            onClick={() => {
              onOpen();
              setOpening(opening + 1);
              setIsOpen(true);
            }}
          >
            <PlusIcon />
            {seen.value.encounters.length > 0
              ? "Add another encounter"
              : "Add encounter"}
          </Button>
        </section>
      )}
      {seen.kind === "storage-failed" && (
        <FailureMessage failure="storage-failed" />
      )}
      <Drawer
        open={isOpen}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
        disablePointerDismissal
      >
        <DrawerContent
          size="full"
          className="scroll-pt-34 scroll-pb-10 pb-[max(1.25rem,var(--inset-bottom))]"
          finalFocus={() => add.current ?? focusAfterForm.current}
        >
          <EncounterForm
            key={opening}
            account={account}
            day={day}
            isSavingRef={isSavingRef}
            onCancel={close}
            onSaved={() => {
              close();
              onSaved();
            }}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}

function EncounterRow({
  activityLabel,
  ownOrgasm,
  reportedProtectionMethods = [],
}: SexualEncounter) {
  const activity = activities.find(({ value }) => value === activityLabel);
  const orgasm = orgasms.find(({ value }) => value === ownOrgasm);
  return (
    <li className="flex min-h-15 items-center gap-3 py-2">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground"
      >
        <HeartIcon />
      </span>
      <div className="min-w-0 leading-[1.3] *:not-first:text-sm *:not-first:font-semibold *:not-first:text-muted-foreground">
        <p className="font-extrabold">{activity?.label ?? "Encounter"}</p>
        {reportedProtectionMethods.length > 0 && (
          <p>{methodsText(reportedProtectionMethods)}</p>
        )}
        {orgasm && <p>Orgasm: {orgasm.label}</p>}
      </div>
    </li>
  );
}

function methodsText(
  methods: NonNullable<SexualEncounter["reportedProtectionMethods"]>,
) {
  const named = methods
    .slice(0, 2)
    .map((method) => methodDrawings[method].label)
    .join(", ");
  return methods.length > 2
    ? `${named} and ${String(methods.length - 2)} more`
    : named;
}
