import { ProductionCalendar } from "./production-calendar.tsx";
import { ovulationPassed } from "./scenes.ts";

export function StripsOvulationPassed() {
  return <ProductionCalendar scene={ovulationPassed} />;
}
