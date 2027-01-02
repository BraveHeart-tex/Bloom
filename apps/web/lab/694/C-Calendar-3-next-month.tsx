import { ProductionCalendar } from "./production-calendar.tsx";
import { nextMonth } from "./scenes.ts";

const taps = ["Next month"];

export function StripsNextMonth() {
  return <ProductionCalendar scene={nextMonth} taps={taps} />;
}
