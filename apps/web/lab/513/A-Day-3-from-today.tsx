import { fromToday } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFromToday() {
  return <DraftDayDetail direction="A" {...fromToday} />;
}
