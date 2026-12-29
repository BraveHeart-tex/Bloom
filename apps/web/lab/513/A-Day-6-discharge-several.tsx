import { dischargeSeveral } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListDischargeSeveral() {
  return <DraftDayDetail direction="A" {...dischargeSeveral} />;
}
