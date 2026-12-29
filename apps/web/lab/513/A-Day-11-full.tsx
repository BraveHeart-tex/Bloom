import { full } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFull() {
  return <DraftDayDetail direction="A" {...full} />;
}
