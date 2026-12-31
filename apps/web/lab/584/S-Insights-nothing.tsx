import { DraftInsights, NoPeriods } from "./draft-insights.tsx";

export function NothingRecorded() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods className="py-10" companionClassName="size-50" />
    </DraftInsights>
  );
}
