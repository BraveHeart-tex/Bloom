import { DraftCalendar } from "./draft-calendar.tsx";
import { onlyToday } from "./scenes.ts";

export function CutOutOnlyToday() {
  return <DraftCalendar scene={onlyToday} look="cutout" />;
}
