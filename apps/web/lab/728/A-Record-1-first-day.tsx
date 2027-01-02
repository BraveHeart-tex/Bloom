import { DraftRecord } from "./draft-record.tsx";
import { acrossWeeks } from "./story.ts";

export function BandFirstDay() {
  return <DraftRecord scene={acrossWeeks} look="band" />;
}
