import { failed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFailed() {
  return <DraftDayDetail direction="A" {...failed} />;
}
