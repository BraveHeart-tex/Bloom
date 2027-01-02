import { ProductionCalendar } from "./production-calendar.tsx";
import { expectedDay } from "./scenes.ts";

const taps = ["29Tuesday, December 29"];

export function StripsExpectedDay() {
  return <ProductionCalendar scene={expectedDay} taps={taps} />;
}
