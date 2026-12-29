import { empty } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsEmpty() {
  return <DraftDayDetail direction="G" {...empty} />;
}
