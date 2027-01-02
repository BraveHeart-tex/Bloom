import { ProductionCalendar } from "./production-calendar.tsx";
import { busyMonth } from "./scenes.ts";

const taps = ["What do the marks mean?"];

export function StripsKeyBusy() {
  return <ProductionCalendar scene={busyMonth} taps={taps} />;
}
