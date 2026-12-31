import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedRange } from "./scenes.ts";

export function CutOutExpectedRange() {
  return <DraftCalendar scene={expectedRange} look="cutout" />;
}
