import { dischargeOne } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsDischargeOne() {
  return <DraftDayDetail {...dischargeOne} />;
}
