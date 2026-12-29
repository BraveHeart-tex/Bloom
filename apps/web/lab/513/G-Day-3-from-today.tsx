import { moodFromToday } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFromToday() {
  return <DraftDayDetail direction="G" {...moodFromToday} />;
}
