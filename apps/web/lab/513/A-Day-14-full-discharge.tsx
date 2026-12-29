import { fullDischarge } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFullDischarge() {
  return <DraftDayDetail direction="A" {...fullDischarge} />;
}
