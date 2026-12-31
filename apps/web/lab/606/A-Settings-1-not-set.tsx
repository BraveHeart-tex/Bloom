import { DraftLength } from "./draft-length.tsx";
import { LengthStepper } from "./draft-stepper.tsx";

export function StepperNotSet() {
  return (
    <DraftLength>
      <LengthStepper size="large" start={28} />
    </DraftLength>
  );
}
