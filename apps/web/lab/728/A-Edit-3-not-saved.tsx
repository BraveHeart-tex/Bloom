import { DraftSheet } from "./draft-sheet.tsx";
import { editNotSaved } from "./story.ts";

export function BandEditNotSaved() {
  return <DraftSheet scene={editNotSaved} />;
}
