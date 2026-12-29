import { full } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsFull() {
  return <DraftDayDetail direction="G" {...full} />;
}
