import { symptoms } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorSymptoms() {
  return <DraftDayDetail direction="C" {...symptoms} />;
}
