import { ProductionCalendar } from "./production-calendar.tsx";
import { lateMonth } from "./scenes.ts";

export function StripsLate() {
  return <ProductionCalendar scene={lateMonth} />;
}
