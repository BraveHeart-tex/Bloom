import { type RefObject, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import type { AccountSession, DayEncounters } from "../local";
import { monthDay } from "./dates.ts";
import {
  deleteEncounterProblem,
  SaveActions,
  usePeriodSave,
} from "./period-saving.tsx";

export function DeleteEncounter({
  account,
  encounter: { id, revision, date, activityLabel },
  isSavingRef,
  onDeleted,
}: {
  readonly account: AccountSession;
  readonly encounter: DayEncounters["encounters"][number];
  readonly isSavingRef: RefObject<boolean>;
  readonly onDeleted: () => void;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const isDeletedRef = useRef(false);
  const saving = usePeriodSave({
    isSavingRef,
    command: () => account.deleteEncounter({ id, expectedRevision: revision }),
    explain: deleteEncounterProblem,
    onSaved: () => {
      isDeletedRef.current = true;
      setIsAsking(false);
      onDeleted();
    },
  });
  const close = () => {
    if (!isSavingRef.current) setIsAsking(false);
  };
  return (
    <>
      <Button
        ref={opener}
        variant="link"
        size="compact"
        className="self-center font-black text-destructive underline"
        onClick={() => {
          if (isSavingRef.current) return;
          saving.clearProblem();
          setIsAsking(true);
        }}
      >
        Delete encounter
      </Button>
      <Drawer
        open={isAsking}
        onOpenChange={(_, change) => {
          if (isSavingRef.current) change.cancel();
          else close();
        }}
      >
        <DrawerContent
          className="gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
          finalFocus={() => (isDeletedRef.current ? false : opener.current)}
        >
          <div className="-mb-4">
            <DrawerTitle>Delete this encounter?</DrawerTitle>
          </div>
          <p className="leading-[1.45] text-muted-foreground">
            The {activityLabel && `${activityLabel} `}encounter on{" "}
            {monthDay(date)} will be removed from your history. This can’t be
            undone.
          </p>
          <SaveActions
            name="Delete encounter"
            variant="destructive"
            saving={saving}
            onCancel={close}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}
