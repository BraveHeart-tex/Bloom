import { dischargeSeveral } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsDischargeSeveral() {
  return <DraftDayDetail direction="B" {...dischargeSeveral} />;
}
