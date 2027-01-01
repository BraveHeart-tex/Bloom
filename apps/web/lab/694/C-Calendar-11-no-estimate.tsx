import { DraftCalendar } from "./draft-calendar.tsx";
import { noEstimate } from "./scenes.ts";

export function StripsNoEstimate() {
  return <DraftCalendar scene={noEstimate} />;
}
