import { ShippedToday } from "./shipped-today.tsx";
import { expectedToday } from "./story.ts";

export function SentenceExpectedToday() {
  return <ShippedToday scene={expectedToday} />;
}
