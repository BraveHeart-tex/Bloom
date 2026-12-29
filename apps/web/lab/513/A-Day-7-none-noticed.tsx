import { noneNoticed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListNoneNoticed() {
  return <DraftDayDetail direction="A" {...noneNoticed} />;
}
