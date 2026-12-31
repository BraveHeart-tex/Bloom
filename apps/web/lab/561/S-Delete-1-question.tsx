import { BuiltDay } from "./built-day.tsx";
import { two } from "./encounters.ts";

const taps = ["Edit encounter 1", "Delete encounter"];

export function DeleteQuestion() {
  return <BuiltDay encounters={two} taps={taps} />;
}
