import { MonthCard } from "./draft-lists.tsx";
import { between } from "./stretches.ts";

export function UnderTheMonthMarked() {
  return <MonthCard month="2026-11" shown={[between]} marked={[between]} />;
}
