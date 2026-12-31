import { BloomAsks } from "./bloom-asks.tsx";
import { earlier, recordedEarlier } from "./story.ts";

export function BloomNoLastDay() {
  return <BloomAsks account={recordedEarlier} step="period" start={earlier} />;
}
