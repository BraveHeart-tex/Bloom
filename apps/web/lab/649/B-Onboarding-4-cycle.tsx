import { BloomAsks } from "./bloom-asks.tsx";
import { recent, recordedWithLength } from "./story.ts";

export function BloomCycle() {
  return <BloomAsks account={recordedWithLength} step="cycle" start={recent} />;
}
