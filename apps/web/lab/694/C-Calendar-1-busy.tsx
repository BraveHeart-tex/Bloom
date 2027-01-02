import { ProductionCalendar } from "./production-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function StripsBusy() {
  return <ProductionCalendar scene={busyMonth} />;
}
