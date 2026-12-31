import { BloomAsks } from "./bloom-asks.tsx";
import { recent, recordedRecent } from "./story.ts";

export function BloomNotSaved() {
  return (
    <BloomAsks
      account={recordedRecent}
      step="period"
      start={recent}
      hasFailed
    />
  );
}
