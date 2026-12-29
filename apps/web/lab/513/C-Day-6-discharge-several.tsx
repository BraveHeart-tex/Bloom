import { dischargeSeveral } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorDischargeSeveral() {
  return <DraftDayDetail direction="C" {...dischargeSeveral} />;
}
