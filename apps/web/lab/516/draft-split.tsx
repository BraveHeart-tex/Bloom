import { SplitQuestion } from "../../src/app/split-question.tsx";
import { date } from "../fixtures.ts";
import { QuestionDrawer } from "./draft-parts.tsx";
import { account } from "./stretches.ts";

const doNothing = () => undefined;
const isSavingRef = { current: false };

export function SplitFromCalendar() {
  return (
    <QuestionDrawer>
      <SplitQuestion
        account={account}
        isSavingRef={isSavingRef}
        entry={{
          dates: { start: date("2026-11-10"), end: date("2026-11-14") },
        }}
        split={{
          kind: "resolution-required",
          gapId: "synthetic-gap",
          sides: {
            earlier: {
              afterDay: date("2026-10-06"),
              beforeDay: date("2026-11-10"),
            },
            later: {
              afterDay: date("2026-11-14"),
              beforeDay: date("2026-12-01"),
            },
          },
        }}
        onSaved={doNothing}
        onSplit={doNothing}
        onCancel={doNothing}
      />
    </QuestionDrawer>
  );
}

export function SplitFromToday() {
  return (
    <QuestionDrawer>
      <SplitQuestion
        account={account}
        isSavingRef={isSavingRef}
        entry={{ dates: { start: date("2026-12-22") } }}
        split={{
          kind: "resolution-required",
          gapId: "synthetic-gap",
          sides: {
            earlier: {
              afterDay: date("2026-12-05"),
              beforeDay: date("2026-12-22"),
            },
            later: { afterDay: date("2026-12-22") },
          },
        }}
        onSaved={doNothing}
        onSplit={doNothing}
        onCancel={doNothing}
      />
    </QuestionDrawer>
  );
}
