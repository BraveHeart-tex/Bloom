import { DraftCalendar } from "./draft-calendar.tsx";
import { onlyToday } from "./scenes.ts";

export function UnderlineOnlyToday() {
  return <DraftCalendar scene={onlyToday} look="underline" />;
}
