import { BuiltToday } from "../602/built-tab.tsx";
import { nothingRecorded } from "./story.ts";

export function QuietStart() {
  return <BuiltToday account={nothingRecorded} />;
}
