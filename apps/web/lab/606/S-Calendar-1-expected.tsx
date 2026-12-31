import { DraftCalendar } from "./draft-calendar.tsx";
import { beforeDay } from "./parts.tsx";

export function OneDayExpected() {
  return <DraftCalendar today={beforeDay} />;
}
