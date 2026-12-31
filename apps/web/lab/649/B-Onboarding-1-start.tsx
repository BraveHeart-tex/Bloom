import { BloomAsks } from "./bloom-asks.tsx";
import { nothingRecorded } from "./story.ts";

export function BloomStart() {
  return <BloomAsks account={nothingRecorded} step="start" />;
}
