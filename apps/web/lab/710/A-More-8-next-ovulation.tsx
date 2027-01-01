import { ShippedToday } from "./shipped-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Ovulation"];

export function MoreNextOvulation() {
  return <ShippedToday scene={countdown} taps={taps} />;
}
