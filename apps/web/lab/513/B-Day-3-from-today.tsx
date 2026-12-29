import { fromToday } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsFromToday() {
  return <DraftDayDetail direction="B" {...fromToday} />;
}
