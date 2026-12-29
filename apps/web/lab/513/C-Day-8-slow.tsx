import { slow } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorSlow() {
  return <DraftDayDetail direction="C" {...slow} />;
}
