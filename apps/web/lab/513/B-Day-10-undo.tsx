import { undo } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsUndo() {
  return <DraftDayDetail direction="B" {...undo} />;
}
