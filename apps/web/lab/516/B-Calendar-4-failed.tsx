import { MonthCard } from "./draft-lists.tsx";
import { between } from "./stretches.ts";

export function UnderTheMonthFailed() {
  return <MonthCard month="2026-11" shown={[between]} failed={between} />;
}
