import { DraftLength } from "./draft-length.tsx";
import { LengthStepper } from "./draft-stepper.tsx";

export function StepperSet() {
  return (
    <DraftLength days={28}>
      <LengthStepper size="large" start={28} />
    </DraftLength>
  );
}
