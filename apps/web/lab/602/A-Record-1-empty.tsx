import { BuiltToday } from "./built-tab.tsx";
import { beforeRecording } from "./story.ts";

const taps = ["Record period"];

export function TwoDatesEmpty() {
  return <BuiltToday account={beforeRecording} taps={taps} />;
}
