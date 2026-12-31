import { DraftLength } from "./draft-length.tsx";
import { LengthWheel } from "./draft-wheel.tsx";

export function WheelNotSet() {
  return (
    <DraftLength>
      <LengthWheel start={28} />
    </DraftLength>
  );
}
