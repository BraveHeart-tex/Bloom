import { BuiltToday } from "./built-tab.tsx";
import { beforeRecordingUsual } from "./story.ts";

const taps = ["Record period"];

export function TwoDatesFilled() {
  return <BuiltToday account={beforeRecordingUsual} taps={taps} />;
}
