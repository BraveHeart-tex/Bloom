import { ProductionCalendar } from "./production-calendar.tsx";
import { ordinaryMonth } from "./scenes.ts";

export function StripsOrdinary() {
  return <ProductionCalendar scene={ordinaryMonth} />;
}
