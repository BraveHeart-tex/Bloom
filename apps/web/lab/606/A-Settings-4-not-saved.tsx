import { DraftLength } from "./draft-length.tsx";
import { LengthWheel } from "./draft-wheel.tsx";

export function WheelNotSaved() {
  return (
    <DraftLength days={28} opensAtOnce hasFailed>
      <LengthWheel start={30} isRefused />
    </DraftLength>
  );
}
