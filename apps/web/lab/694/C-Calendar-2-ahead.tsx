import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationOnPeriod } from "./scenes.ts";

export function SoftAhead() {
  return <DraftCalendar scene={ovulationOnPeriod} look="soft" />;
}
