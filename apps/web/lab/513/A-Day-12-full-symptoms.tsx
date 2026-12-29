import { fullSymptoms } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFullSymptoms() {
  return <DraftDayDetail direction="A" {...fullSymptoms} />;
}
