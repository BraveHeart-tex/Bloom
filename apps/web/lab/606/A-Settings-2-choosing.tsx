import { DraftLength } from "./draft-length.tsx";
import { LengthWheel } from "./draft-wheel.tsx";

export function WheelChoosing() {
  return (
    <DraftLength opensAtOnce>
      <LengthWheel start={28} />
    </DraftLength>
  );
}
