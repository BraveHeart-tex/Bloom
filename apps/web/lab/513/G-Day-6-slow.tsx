import { slow } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsSlow() {
  return <DraftDayDetail {...slow} />;
}
