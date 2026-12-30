import { DraftDay } from "./draft-day.tsx";
import { two } from "./encounters.ts";

export function GroupRowsDayTwo() {
  return <DraftDay look="under-period" encounters={two} />;
}
