import { noneNoticed } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorNoneNoticed() {
  return <DraftDayDetail direction="C" {...noneNoticed} />;
}
