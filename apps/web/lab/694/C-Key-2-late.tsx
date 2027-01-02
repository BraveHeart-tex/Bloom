import { ProductionCalendar } from "./production-calendar.tsx";
import { lateMonth } from "./scenes.ts";

const taps = ["What do the marks mean?"];

export function StripsKeyLate() {
  return <ProductionCalendar scene={lateMonth} taps={taps} />;
}
