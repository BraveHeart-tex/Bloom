import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationToday } from "./scenes.ts";

export function CirclesOvulationToday() {
  return <DraftCalendar scene={ovulationToday} />;
}
