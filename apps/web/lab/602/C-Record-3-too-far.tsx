import { SteppedLastDay } from "./draft-stepper.tsx";
import { tooFarProblem } from "./draft-sheet.tsx";
import { tooFar } from "./story.ts";

export function StepperTooFar() {
  return <SteppedLastDay end={tooFar} problem={tooFarProblem} />;
}
