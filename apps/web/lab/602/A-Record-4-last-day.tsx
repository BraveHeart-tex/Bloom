import { BuiltToday } from "./built-tab.tsx";
import { beforeRecordingUsual } from "./story.ts";

const taps = ["Record period", "Last day"];

export function TwoDatesLastDay() {
  return <BuiltToday account={beforeRecordingUsual} taps={taps} />;
}
