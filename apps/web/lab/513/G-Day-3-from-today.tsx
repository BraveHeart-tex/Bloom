import { fromToday } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFromToday() {
  return <DraftDayDetail {...fromToday} />;
}
