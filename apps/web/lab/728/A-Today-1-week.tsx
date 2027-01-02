import { ShippedToday } from "../710/shipped-today.tsx";
import { countdown } from "../710/story.ts";

export function BandWeek() {
  return <ShippedToday scene={countdown} />;
}
