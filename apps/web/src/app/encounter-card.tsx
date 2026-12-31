import type { CalendarDate, SexualEncounter } from "@bloom/domain";
import { type RefObject, useMemo, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent } from "#ui/drawer";
import { ChevronIcon, HeartIcon, PlusIcon } from "#ui/icons";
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
  onFinished,
}: {
  readonly account: AccountSession;
  readonly day: CalendarDate;
  readonly focusAfterForm: RefObject<HTMLElement | null>;
  readonly onOpen: () => void;
  readonly onFinished: (outcome: "Saved" | "Encounter deleted") => void;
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
  const [opened, setOpened] = useState<DayEncounters["encounters"][number]>();
  const returnTo = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const isSavingRef = useRef(false);
  const add = useRef<HTMLButtonElement>(null);
  if (isOpen && seen.kind === "read" && !seen.value.enabled) setIsOpen(false);
  const close = () => {
    if (!isSavingRef.current) setIsOpen(false);
  };
  const open = (encounter: typeof opened, opener: HTMLButtonElement) => {
    returnTo.current = opener;
    onOpen();
    setOpened(encounter);
    setOpening(opening + 1);
    setIsOpen(true);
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
              {seen.value.encounters.map((encounter, index) => (
                <EncounterRow
                  key={encounter.id}
                  encounter={encounter}
                  position={index + 1}
                  onOpen={(opener) => {
                    open(encounter, opener);
                  }}
                />
              ))}
            </ul>
          )}
          <Button
            ref={add}
            variant="secondary"
            size="compact"
            className="mt-1.5 gap-1.5 font-black"
            onClick={({ currentTarget }) => {
              open(undefined, currentTarget);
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
          popupRef={sheet}
          size="full"
          className="scroll-pt-34 scroll-pb-10 pb-[max(1.25rem,var(--inset-bottom))]"
          finalFocus={() =>
            returnTo.current?.isConnected
              ? returnTo.current
              : (add.current ?? focusAfterForm.current)
          }
        >
          <EncounterForm
            key={opening}
            account={account}
            day={day}
            encounter={opened}
            isSavingRef={isSavingRef}
            sheet={sheet}
            onCancel={close}
            onSaved={() => {
              close();
              onFinished("Saved");
            }}
            onDeleted={() => {
              returnTo.current = add.current;
              close();
              onFinished("Encounter deleted");
            }}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}

function EncounterRow({
  encounter: { activityLabel, ownOrgasm, reportedProtectionMethods = [] },
  position,
  onOpen,
}: {
  readonly encounter: SexualEncounter;
  readonly position: number;
  readonly onOpen: (opener: HTMLButtonElement) => void;
}) {
  const activity = activities.find(({ value }) => value === activityLabel);
  const orgasm = orgasms.find(({ value }) => value === ownOrgasm);
  return (
    <li>
      <button
        type="button"
        className="flex min-h-15 w-full items-center gap-3 py-2 text-left"
        onClick={({ currentTarget }) => {
          onOpen(currentTarget);
        }}
      >
        <span className="sr-only">Edit encounter {position}, </span>
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground"
        >
          <HeartIcon />
        </span>
        <span className="min-w-0 flex-1 leading-[1.3] *:block *:not-first:text-sm *:not-first:font-semibold *:not-first:text-muted-foreground">
          <span className="font-extrabold">
            {activity?.label ?? "Encounter"}
          </span>
          {reportedProtectionMethods.length > 0 && (
            <span>{methodsText(reportedProtectionMethods)}</span>
          )}
          {orgasm && <span>Orgasm: {orgasm.label}</span>}
        </span>
        <span className="text-muted-foreground">
          <ChevronIcon />
        </span>
      </button>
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
