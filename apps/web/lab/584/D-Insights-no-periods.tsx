import { BuiltHistory } from "./built-history.tsx";

const noPeriods = [] as const;

export function GlanceNoPeriods() {
  return <BuiltHistory history={noPeriods} />;
}
