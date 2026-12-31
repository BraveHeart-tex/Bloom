import { webRoutes } from "@bloom/contracts/web-routes";
import { summarizeCycles } from "@bloom/domain";
import { useHistory } from "../../src/app/history.ts";
import { RecentPeriods } from "../../src/app/recent-periods.tsx";
import { RecordedSymptoms } from "../../src/app/recorded-symptoms.tsx";
import { ShellFrame } from "../shell-frame.tsx";
import { accountOf } from "./built-history.tsx";
import { shortHistory, today } from "./history.ts";

const account = accountOf(shortHistory);

export function GlanceBelow() {
  const { periods, symptoms } = useHistory(account);
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      {periods.kind === "read" && symptoms.kind === "read" && (
        <>
          <RecentPeriods
            periods={periods.value.periods}
            cycles={summarizeCycles(periods.value.periods, periods.value.gaps)}
          />
          <RecordedSymptoms symptoms={symptoms.value.symptoms} today={today} />
        </>
      )}
    </ShellFrame>
  );
}
