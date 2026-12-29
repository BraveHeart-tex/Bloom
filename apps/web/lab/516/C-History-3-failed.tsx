import { HistorySheet } from "./draft-lists.tsx";
import { between } from "./stretches.ts";

export function HistoryListFailed() {
  return <HistorySheet failed={between} />;
}
