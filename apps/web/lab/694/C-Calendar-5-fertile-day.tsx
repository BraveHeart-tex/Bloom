import { DraftCalendar } from "./draft-calendar.tsx";
import { fertileDay } from "./scenes.ts";

export function StripsFertileDay() {
  return <DraftCalendar scene={fertileDay} />;
}
