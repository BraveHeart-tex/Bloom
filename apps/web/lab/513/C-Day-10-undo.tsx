import { undo } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorUndo() {
  return <DraftDayDetail direction="C" {...undo} />;
}
