import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationPassed } from "./scenes.ts";

export function StripsOvulationPassed() {
  return <DraftCalendar scene={ovulationPassed} />;
}
