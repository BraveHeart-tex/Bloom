import { future } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFuture() {
  return <DraftDayDetail {...future} />;
}
