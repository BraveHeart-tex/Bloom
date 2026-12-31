import { BuiltDay } from "./built-day.tsx";
import { two } from "./encounters.ts";

const taps = ["Edit encounter 1"];

export function ShortFormEdit() {
  return <BuiltDay encounters={two} taps={taps} />;
}
