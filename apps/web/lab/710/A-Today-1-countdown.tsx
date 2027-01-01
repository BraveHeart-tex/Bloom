import { ShippedToday } from "./shipped-today.tsx";
import { countdown } from "./story.ts";

export function SentenceCountdown() {
  return <ShippedToday scene={countdown} />;
}
