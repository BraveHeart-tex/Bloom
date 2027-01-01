import { ShippedToday } from "./shipped-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Cycle phase"];

export function MoreLuteal() {
  return <ShippedToday scene={countdown} taps={taps} />;
}
