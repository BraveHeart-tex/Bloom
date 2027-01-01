import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationDay } from "./scenes.ts";

export function StripsOvulationDay() {
  return <DraftCalendar scene={ovulationDay} />;
}
