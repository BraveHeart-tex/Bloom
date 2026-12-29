import { HistorySheet } from "./draft-lists.tsx";
import { between } from "./stretches.ts";

export function HistoryListMarked() {
  return <HistorySheet marked={[between]} />;
}
