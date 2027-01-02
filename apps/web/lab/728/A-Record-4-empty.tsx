import { DraftSheet } from "./draft-sheet.tsx";
import { recordEmpty } from "./story.ts";

export function BandEmpty() {
  return <DraftSheet scene={recordEmpty} />;
}
