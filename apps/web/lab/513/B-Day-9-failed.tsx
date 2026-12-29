import { failed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsFailed() {
  return <DraftDayDetail direction="B" {...failed} />;
}
