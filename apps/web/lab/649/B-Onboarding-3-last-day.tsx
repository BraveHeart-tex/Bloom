import { BloomAsks } from "./bloom-asks.tsx";
import { recent, recordedRecent } from "./story.ts";

export function BloomLastDay() {
  return <BloomAsks account={recordedRecent} step="period" start={recent} />;
}
