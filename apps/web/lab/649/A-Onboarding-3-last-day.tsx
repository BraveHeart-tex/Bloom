import { BuiltToday } from "../602/built-tab.tsx";
import { recordsStart } from "./story.ts";

const taps = ["Tuesday, December 29", "Save December 29"];

export function QuietLastDay() {
  return <BuiltToday account={recordsStart} taps={taps} />;
}
