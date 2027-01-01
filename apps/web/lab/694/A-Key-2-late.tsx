import { DraftCalendar } from "./draft-calendar.tsx";
import { lateMonth } from "./scenes.ts";

export function CirclesKeyLate() {
  return <DraftCalendar scene={lateMonth} isSheetOpen />;
}
