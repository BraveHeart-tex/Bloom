import { useState } from "react";
import { CalendarIcon, ChevronIcon } from "#ui/icons";
import {
  averageNote,
  DraftSettings,
  LengthRow,
} from "../606/draft-settings.tsx";
import { Actions, Sheet, TextAction } from "./draft-sheet.tsx";
import { Wheel } from "./draft-wheel.tsx";

const lengths = Array.from({ length: 14 }, (_, index) => String(index + 1));
const startsOn = 5;
const doNothing = () => undefined;
const inDays = (length: number) =>
  `${String(length)} ${length === 1 ? "day" : "days"}`;

export function UsualLength({
  length,
  cycle,
  opensAtOnce = false,
  failedOn,
}: {
  readonly length?: number;
  readonly cycle?: number;
  readonly opensAtOnce?: boolean;
  readonly failedOn?: number;
}) {
  const [isOpen, setIsOpen] = useState(opensAtOnce);
  const value = length === undefined ? "Not set" : inDays(length);
  return (
    <DraftSettings
      cycle={
        <div className="divide-y divide-border">
          <button
            type="button"
            className="flex min-h-13 w-full items-center gap-3 rounded-t-xl pr-3.5 pl-3 text-left font-bold focus-visible:-outline-offset-2"
            onClick={() => {
              setIsOpen(true);
            }}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground [&_svg]:size-5">
              <CalendarIcon />
            </span>
            <span className="flex-1">Usual period length</span>
            <span className="text-md text-muted-foreground">{value}</span>
            <span className="text-muted-foreground">
              <ChevronIcon />
            </span>
          </button>
          <LengthRow days={cycle} onOpen={doNothing} />
        </div>
      }
      note={cycle === undefined ? undefined : averageNote}
    >
      <Sheet
        title="Usual period length"
        line="From the first day to the last, both included."
        action={
          length !== undefined && (
            <TextAction className="-mr-3.5">Clear</TextAction>
          )
        }
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      >
        <Wheel
          name="Usual period length"
          rows={lengths}
          start={(failedOn ?? length ?? startsOn) - 1}
          unit={(row) => (row === 0 ? "day" : "days")}
          isRefused={failedOn !== undefined}
        />
        <Actions
          name="Save"
          onCancel={() => {
            setIsOpen(false);
          }}
          problem={
            failedOn === undefined
              ? undefined
              : {
                  title: "Not saved",
                  detail: `Your usual period length is still ${value.toLowerCase()}. Try again.`,
                  canRetry: true,
                }
          }
        />
      </Sheet>
    </DraftSettings>
  );
}
