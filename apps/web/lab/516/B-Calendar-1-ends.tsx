import { MonthCard } from "./draft-lists.tsx";
import { before, between } from "./stretches.ts";

export function UnderTheMonthEnds() {
  return <MonthCard month="2026-10" shown={[between, before]} />;
}
