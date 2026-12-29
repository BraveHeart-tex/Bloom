import { future } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function SharedFuture() {
  return <DraftDayDetail direction="A" {...future} />;
}
