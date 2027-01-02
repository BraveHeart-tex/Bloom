import { ProductionCalendar } from "./production-calendar.tsx";
import { ovulationOnPeriod } from "./scenes.ts";

const taps = ["13Sunday, December 13"];

export function StripsOvulationOnPeriod() {
  return <ProductionCalendar scene={ovulationOnPeriod} taps={taps} />;
}
