import { fromToday } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorFromToday() {
  return <DraftDayDetail direction="C" {...fromToday} />;
}
