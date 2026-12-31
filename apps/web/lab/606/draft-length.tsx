import { type ReactNode, useState } from "react";
import {
  averageNote,
  DraftSettings,
  LengthRow,
  notSetNote,
} from "./draft-settings.tsx";
import { LengthSheet } from "./draft-sheet.tsx";

export function DraftLength({
  days,
  opensAtOnce = false,
  hasFailed = false,
  children,
}: {
  readonly days?: number;
  readonly opensAtOnce?: boolean;
  readonly hasFailed?: boolean;
  readonly children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(opensAtOnce);
  return (
    <DraftSettings
      cycle={
        <LengthRow
          days={days}
          onOpen={() => {
            setIsOpen(true);
          }}
        />
      }
      note={days === undefined ? notSetNote : averageNote}
    >
      <LengthSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        hasFailed={hasFailed}
        isSet={days !== undefined}
      >
        {children}
      </LengthSheet>
    </DraftSettings>
  );
}
