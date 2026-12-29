import { fullDischarge } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFullEnd() {
  return <DraftDayDetail direction="G" {...fullDischarge} />;
}
