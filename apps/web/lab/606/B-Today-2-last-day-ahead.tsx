import { DraftLastDay } from "./draft-last-day.tsx";
import { InfoButton } from "./parts.tsx";

export function LineLastDayAhead() {
  return (
    <DraftLastDay
      inFocal={
        <p className="relative mt-1.5 flex items-center justify-center text-muted-foreground">
          Your period may start around July 22
          <InfoButton className="-my-2 -mr-3" />
        </p>
      }
    />
  );
}
