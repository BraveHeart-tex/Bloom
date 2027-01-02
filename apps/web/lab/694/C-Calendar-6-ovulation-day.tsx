import { ProductionCalendar } from "./production-calendar.tsx";
import { ovulationDay } from "./scenes.ts";

const taps = ["15Tuesday, December 15"];

export function StripsOvulationDay() {
  return <ProductionCalendar scene={ovulationDay} taps={taps} />;
}
