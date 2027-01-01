import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationOnPeriod } from "./scenes.ts";

export function StripsOvulationOnPeriod() {
  return <DraftCalendar scene={ovulationOnPeriod} />;
}
