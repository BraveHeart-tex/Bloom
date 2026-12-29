import { failed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorFailed() {
  return <DraftDayDetail direction="C" {...failed} />;
}
