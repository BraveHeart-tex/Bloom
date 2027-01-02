import { DraftSheet } from "./draft-sheet.tsx";
import { onboardingChosen } from "./story.ts";

export function BandOnboardingChosen() {
  return <DraftSheet scene={onboardingChosen} />;
}
