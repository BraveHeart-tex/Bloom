import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedDay } from "./scenes.ts";

export function SheetHeadsUp() {
  return <DraftCalendar scene={expectedDay} isKeyOpen />;
}
