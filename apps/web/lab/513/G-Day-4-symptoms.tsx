import { cardsSymptoms } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsSymptoms() {
  return <DraftDayDetail direction="G" {...cardsSymptoms} />;
}
