import { DraftCalendar } from "./draft-calendar.tsx";
import { before, between } from "./stretches.ts";

export function CueBothSides() {
  return <DraftCalendar month="2026-10" marked={[before, between]} />;
}
