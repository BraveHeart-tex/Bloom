import { DraftInsights, NoPeriods } from "./draft-insights.tsx";

export function NothingRecorded() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods hasSymptoms={false} />
    </DraftInsights>
  );
}
