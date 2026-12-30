import { DraftDay } from "./draft-day.tsx";
import { two } from "./encounters.ts";

export function ShortDayTwo() {
  return <DraftDay look="tappable" encounters={two} />;
}
