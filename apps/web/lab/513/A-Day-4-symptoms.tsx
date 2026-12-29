import { symptoms } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListSymptoms() {
  return <DraftDayDetail direction="A" {...symptoms} />;
}
