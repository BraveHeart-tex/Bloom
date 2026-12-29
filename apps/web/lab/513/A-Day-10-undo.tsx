import { undo } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListUndo() {
  return <DraftDayDetail direction="A" {...undo} />;
}
