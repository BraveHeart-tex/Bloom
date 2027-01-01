import { BuiltToday } from "../602/built-tab.tsx";
import { longCycleAccount } from "./story.ts";

const taps = ["Ovulation"];

export function MoreReason() {
  return <BuiltToday account={longCycleAccount} taps={taps} />;
}
