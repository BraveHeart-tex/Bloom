import { undo } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsUndo() {
  return <DraftDayDetail direction="G" {...undo} />;
}
