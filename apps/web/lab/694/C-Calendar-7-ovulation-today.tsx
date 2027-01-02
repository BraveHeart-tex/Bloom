import { ProductionCalendar } from "./production-calendar.tsx";
import { ovulationToday } from "./scenes.ts";

export function StripsOvulationToday() {
  return <ProductionCalendar scene={ovulationToday} />;
}
