import { TwoDates } from "./draft-two-dates.tsx";
import { tooFarProblem } from "./draft-sheet.tsx";
import { tooFar } from "./story.ts";

export function TwoDatesTooFar() {
  return <TwoDates end={tooFar} isChoosingEnd problem={tooFarProblem} />;
}
