import { symptoms } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsSymptoms() {
  return <DraftDayDetail direction="B" {...symptoms} />;
}
