import { noneNoticed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsNoneNoticed() {
  return <DraftDayDetail {...noneNoticed} />;
}
