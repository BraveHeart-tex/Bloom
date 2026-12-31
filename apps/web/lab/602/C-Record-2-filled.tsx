import { SteppedLastDay } from "./draft-stepper.tsx";
import { lastDay } from "./story.ts";

export function StepperFilled() {
  return <SteppedLastDay end={lastDay} />;
}
