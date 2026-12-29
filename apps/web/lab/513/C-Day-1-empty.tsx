import { empty } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorEmpty() {
  return <DraftDayDetail direction="C" {...empty} />;
}
