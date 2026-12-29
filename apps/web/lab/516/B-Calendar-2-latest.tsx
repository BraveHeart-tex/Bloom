import { MonthCard } from "./draft-lists.tsx";
import { after } from "./stretches.ts";

export function UnderTheMonthLatest() {
  return <MonthCard month="2026-12" shown={[after]} />;
}
