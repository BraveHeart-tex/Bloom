import { DraftCalendar } from "./draft-calendar.tsx";
import { lateMonth } from "./scenes.ts";

export function StripsKeyLate() {
  return <DraftCalendar scene={lateMonth} isSheetOpen />;
}
