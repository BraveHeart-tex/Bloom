import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationOnPeriod } from "./scenes.ts";

export function StripAhead() {
  return <DraftCalendar scene={ovulationOnPeriod} look="strip" />;
}
