import { fullFlow } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFullFlow() {
  return <DraftDayDetail direction="A" {...fullFlow} />;
}
