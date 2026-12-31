import { BuiltHistory } from "./built-history.tsx";
import { shortHistory } from "./history.ts";

const taps = ["Cramps or pain"];

export function GlanceSymptoms() {
  return <BuiltHistory history={shortHistory} taps={taps} />;
}
