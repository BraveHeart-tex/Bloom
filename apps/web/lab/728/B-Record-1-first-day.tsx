import { DraftRecord } from "./draft-record.tsx";
import { acrossWeeks } from "./story.ts";

export function OutlineFirstDay() {
  return <DraftRecord scene={acrossWeeks} look="outline" />;
}
