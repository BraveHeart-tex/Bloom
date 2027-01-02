import { DraftSheet } from "./draft-sheet.tsx";
import { onboardingStart } from "./story.ts";

export function BandOnboarding() {
  return <DraftSheet scene={onboardingStart} />;
}
