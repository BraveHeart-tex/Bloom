import { empty } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsEmpty() {
  return <DraftDayDetail direction="B" {...empty} />;
}
