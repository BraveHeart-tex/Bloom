import type {
  CalendarDate,
  ProtectionMethod,
  SexualEncounter,
} from "@bloom/domain";
import { type RefObject, useRef, useState } from "react";
import { Button } from "#ui/button";
import { DrawerTitle } from "#ui/drawer";
import type { AccountSession, DayEncounters } from "../local";
import { weekdayDate } from "./dates.ts";
import { Segments } from "./day-choices.tsx";
import { SaveStatus } from "./day-logging.tsx";
import { DeleteEncounter } from "./delete-encounter.tsx";
import { activities, orgasms } from "./encounter-answers.ts";
import { BandAlert, MessageBand } from "./message-band.tsx";
import { MessagePresence } from "./moving-message.tsx";
import { encounterChangedElsewhere } from "./period-saving.tsx";
import { ProtectionCard } from "./protection-methods.tsx";

interface Answers {
  readonly activity?: SexualEncounter["activityLabel"] | undefined;
  readonly orgasm?: SexualEncounter["ownOrgasm"] | undefined;
  readonly methods: readonly ProtectionMethod[];
}

export function EncounterForm({
  account,
  day,
  encounter,
  isSavingRef,
  sheet,
  onCancel,
  onSaved,
  onDeleted,
}: {
  readonly account: AccountSession;
  readonly day: CalendarDate;
  readonly encounter: DayEncounters["encounters"][number] | undefined;
  readonly isSavingRef: RefObject<boolean>;
  readonly sheet: RefObject<HTMLElement | null>;
  readonly onCancel: () => void;
  readonly onSaved: () => void;
  readonly onDeleted: () => void;
}) {
  const [{ activity, orgasm, methods }, setAnswers] = useState<Answers>({
    activity: encounter?.activityLabel,
    orgasm: encounter?.ownOrgasm,
    methods: encounter?.reportedProtectionMethods ?? [],
  });
  const [status, setStatus] = useState<"saving" | "not-saved" | "changed">();
  const done = useRef<HTMLButtonElement>(null);
  const answer = (answered: Partial<Answers>) => {
    if (!isSavingRef.current)
      setAnswers((current) => ({ ...current, ...answered }));
  };
  const save = async () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setStatus("saving");
    const details = {
      ...(activity && { activityLabel: activity }),
      ...(orgasm && { ownOrgasm: orgasm }),
      ...(methods.length > 0 && { reportedProtectionMethods: methods }),
    };
    const result = await (
      encounter
        ? account.editEncounter({
            id: encounter.id,
            expectedRevision: encounter.revision,
            details,
          })
        : account.addEncounter({ date: day, ...details })
    ).finally(() => {
      isSavingRef.current = false;
    });
    if (result.kind === "committed") onSaved();
    else if (result.kind === "conflict" && result.reason === "stale-revision") {
      sheet.current?.focus({ preventScroll: true });
      setStatus("changed");
    }
    // CONSTRAINT: signing out or turning the section off in another tab closes the form, with no alert over intimate answers.
    else if (result.kind === "fenced" || result.kind === "conflict")
      setStatus(undefined);
    else setStatus("not-saved");
  };
  return (
    <>
      <div className="sticky top-0 z-10 shrink-0 border-b border-border bg-background px-4 pt-1.5 pb-2">
        <div className="flex items-center justify-between">
          <Button
            variant="link"
            size="compact"
            className="-ml-1.5 font-extrabold"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            ref={done}
            variant="secondary"
            size="compact"
            className="px-5 font-black"
            disabled={status === "changed"}
            onClick={() => {
              void save();
            }}
          >
            Done
          </Button>
        </div>
        <div className="mt-1 pl-2">
          <DrawerTitle>
            {encounter ? "Edit encounter" : "New encounter"}
          </DrawerTitle>
        </div>
        <div className="mt-0.5 flex min-h-5 items-center justify-between gap-3 px-2 text-sm font-extrabold">
          <span className="text-muted-foreground">
            {weekdayDate(day, "short")}
          </span>
          <span role="status">
            <SaveStatus status={status === "changed" ? "not-saved" : status} />
          </span>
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
                answer({ activity: value });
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
                answer({ orgasm: value });
              }}
            />
          </div>
        </section>
        <ProtectionCard
          chosen={methods}
          onChange={(chosen) => {
            answer({ methods: chosen });
          }}
        />
        <p className="mx-4 text-sm leading-[1.4] text-muted-foreground">
          Everything here is optional. To clear an answer, tap it again.
        </p>
        {encounter && (
          <DeleteEncounter
            account={account}
            encounter={encounter}
            isSavingRef={isSavingRef}
            onDeleted={onDeleted}
          />
        )}
      </div>
      <MessageBand message={status} lastUsed={done}>
        <MessagePresence>
          {status === "not-saved" && (
            <BandAlert
              title="Encounter wasn’t saved"
              detail="Your answers are still here."
            >
              <Button
                size="compact"
                className="px-5 font-black shadow-none"
                onClick={() => {
                  done.current?.focus();
                  void save();
                }}
              >
                Retry
              </Button>
            </BandAlert>
          )}
        </MessagePresence>
        <MessagePresence>
          {status === "changed" && (
            <BandAlert
              title={encounterChangedElsewhere}
              detail="Nothing was saved. Cancel to see the change."
            >
              {null}
            </BandAlert>
          )}
        </MessagePresence>
      </MessageBand>
    </>
  );
}
