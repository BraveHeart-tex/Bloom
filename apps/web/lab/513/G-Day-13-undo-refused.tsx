import { undoRefused } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsUndoRefused() {
  return <DraftDayDetail {...undoRefused} />;
}
