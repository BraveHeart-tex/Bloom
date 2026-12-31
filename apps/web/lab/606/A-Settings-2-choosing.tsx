import { DraftLength } from "./draft-length.tsx";
import { LengthStepper } from "./draft-stepper.tsx";

export function StepperChoosing() {
  return (
    <DraftLength opensAtOnce>
      <LengthStepper size="large" start={28} />
    </DraftLength>
  );
}
