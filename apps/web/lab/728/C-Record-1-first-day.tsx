import { DraftRecord } from "./draft-record.tsx";
import { acrossWeeks } from "./story.ts";

export function TrackFirstDay() {
  return <DraftRecord scene={acrossWeeks} look="track" />;
}
