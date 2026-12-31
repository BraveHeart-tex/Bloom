import { DraftLength } from "./draft-length.tsx";
import { LengthWheel } from "./draft-wheel.tsx";

export function WheelSet() {
  return (
    <DraftLength days={28}>
      <LengthWheel start={28} />
    </DraftLength>
  );
}
