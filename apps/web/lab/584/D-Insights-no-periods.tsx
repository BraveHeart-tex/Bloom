import { DraftInsights, NoPeriods } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { symptomRecords } from "./history.ts";

export function GlanceNoPeriods() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods className="py-6" companionClassName="size-32" />
      <Symptoms records={symptomRecords} />
    </DraftInsights>
  );
}
