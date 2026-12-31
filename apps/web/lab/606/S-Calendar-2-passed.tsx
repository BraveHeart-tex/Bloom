import { DraftCalendar } from "./draft-calendar.tsx";
import { afterDay } from "./parts.tsx";

export function OneDayGone() {
  return <DraftCalendar today={afterDay} />;
}
