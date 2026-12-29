import { dischargeOne } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsDischargeOne() {
  return <DraftDayDetail direction="B" {...dischargeOne} />;
}
