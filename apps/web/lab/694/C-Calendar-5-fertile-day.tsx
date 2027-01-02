import { ProductionCalendar } from "./production-calendar.tsx";
import { fertileDay } from "./scenes.ts";

const taps = ["13Sunday, December 13"];

export function StripsFertileDay() {
  return <ProductionCalendar scene={fertileDay} taps={taps} />;
}
