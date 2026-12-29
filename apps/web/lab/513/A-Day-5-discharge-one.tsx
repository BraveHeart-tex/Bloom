import { dischargeOne } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListDischargeOne() {
  return <DraftDayDetail direction="A" {...dischargeOne} />;
}
