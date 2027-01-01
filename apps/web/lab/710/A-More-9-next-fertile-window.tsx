import { ShippedToday } from "./shipped-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Fertile window"];

export function MoreNextFertileWindow() {
  return <ShippedToday scene={countdown} taps={taps} />;
}
