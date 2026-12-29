import { empty } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListEmpty() {
  return <DraftDayDetail direction="A" {...empty} />;
}
