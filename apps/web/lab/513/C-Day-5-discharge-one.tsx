import { dischargeOne } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorDischargeOne() {
  return <DraftDayDetail direction="C" {...dischargeOne} />;
}
