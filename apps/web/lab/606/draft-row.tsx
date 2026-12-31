import type { ReactNode } from "react";
import { Button } from "#ui/button";
import {
  averageNote,
  CycleIcon,
  DraftSettings,
  notSetNote,
} from "./draft-settings.tsx";
import { LengthStepper } from "./draft-stepper.tsx";

export function DraftRow({
  state,
}: {
  readonly state: "not-set" | "choosing" | "set" | "not-saved";
}) {
  const isEditing = state === "choosing" || state === "not-saved";
  const ends: Record<typeof state, ReactNode> = {
    "not-set": <RowAction>Set</RowAction>,
    choosing: <LengthStepper size="row" start={28} />,
    set: (
      <>
        <span className="text-md text-muted-foreground">28 days</span>
        <RowAction>Change</RowAction>
      </>
    ),
    "not-saved": <LengthStepper size="row" start={30} />,
  };
  return (
    <DraftSettings
      cycle={
        <>
          <div className="flex min-h-13 items-center gap-3 pr-1.5 pl-3 font-bold">
            <CycleIcon />
            <span className="flex-1">Cycle length</span>
            {ends[state]}
          </div>
          {isEditing && (
            <div className="flex items-center justify-end gap-2 border-t border-border p-1.5">
              {state === "not-saved" && (
                <Button
                  variant="link"
                  size="compact"
                  className="mr-auto font-black underline"
                >
                  Clear
                </Button>
              )}
              <Button variant="ghost" size="compact">
                Cancel
              </Button>
              <Button variant="secondary" size="compact" className="px-5">
                Save
              </Button>
            </div>
          )}
        </>
      }
      note={state === "not-set" ? notSetNote : averageNote}
      hasFailed={state === "not-saved"}
    />
  );
}

function RowAction({ children }: { readonly children: string }) {
  return (
    <Button
      variant="link"
      size="compact"
      className="px-2 font-black underline"
      aria-label={`${children} cycle length`}
    >
      {children}
    </Button>
  );
}
