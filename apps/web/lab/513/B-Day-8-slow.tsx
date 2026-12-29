import { slow } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsSlow() {
  return <DraftDayDetail direction="B" {...slow} />;
}
