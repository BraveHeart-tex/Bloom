import { DraftLength } from "./draft-length.tsx";
import { LengthStepper } from "./draft-stepper.tsx";

export function StepperNotSaved() {
  return (
    <DraftLength days={28} opensAtOnce hasFailed>
      <LengthStepper size="large" start={30} isRefused />
    </DraftLength>
  );
}
