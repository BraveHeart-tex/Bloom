import { failed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFailed() {
  return <DraftDayDetail {...failed} />;
}
