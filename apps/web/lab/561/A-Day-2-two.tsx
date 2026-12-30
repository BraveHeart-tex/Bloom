import { DraftDay } from "./draft-day.tsx";
import { two } from "./encounters.ts";

export function AllOpenDayTwo() {
  return <DraftDay look="row-actions" encounters={two} />;
}
