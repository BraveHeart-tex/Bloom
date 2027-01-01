import { FarAwayToday } from "./far-away-today.tsx";
import { notSetAccount } from "./story.ts";

const taps = ["Ovulation"];

export function MoreContraceptionNotSet() {
  return <FarAwayToday account={notSetAccount} taps={taps} />;
}
