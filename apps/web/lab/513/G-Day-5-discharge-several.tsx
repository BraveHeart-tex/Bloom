import { dischargeSeveral } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsDischargeSeveral() {
  return <DraftDayDetail {...dischargeSeveral} />;
}
