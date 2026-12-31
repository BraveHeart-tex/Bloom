import { BuiltHistory } from "./built-history.tsx";
import { shortHistory } from "./history.ts";

const taps = ["See all"];

export function GlanceHistoryShort() {
  return <BuiltHistory history={shortHistory} taps={taps} />;
}
