import { noneNoticed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsNoneNoticed() {
  return <DraftDayDetail direction="B" {...noneNoticed} />;
}
