import { slow } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListSlow() {
  return <DraftDayDetail direction="A" {...slow} />;
}
