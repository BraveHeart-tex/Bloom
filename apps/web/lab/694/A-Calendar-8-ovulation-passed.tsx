import { DraftCalendar } from "./draft-calendar.tsx";
import { ovulationPassed } from "./scenes.ts";

export function CirclesOvulationPassed() {
  return <DraftCalendar scene={ovulationPassed} />;
}
