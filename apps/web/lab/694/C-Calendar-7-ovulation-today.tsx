import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationToday } from "./scenes.ts";

export function StripsOvulationToday() {
  return <DraftCalendar scene={ovulationToday} />;
}
