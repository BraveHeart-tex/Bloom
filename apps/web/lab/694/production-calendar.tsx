import { addDays, inclusiveSpan } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { useState } from "react";
import { Calendar } from "../../src/app/calendar.tsx";
import { useHistory } from "../../src/app/history.ts";
import { accountOf } from "../632/scenes.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { useTaps } from "../use-taps.ts";
import type { CycleScene } from "./scenes.ts";

const noTaps: readonly string[] = [];

const forecastOf = ({
  today,
  ovulation,
  estimate,
  laterEstimate,
  laterOvulations,
  lateSince,
}: CycleScene) => ({
  ...(estimate && {
    expectedPeriod: {
      start: estimate.start,
      end: estimate.end ?? estimate.start,
      later: laterEstimate ? [laterEstimate] : [],
      basis: { kind: "starting-cycle" as const, cycleLength: 28 },
    },
  }),
  ...(lateSince && {
    expectedPeriod: {
      start: lateSince,
      end: addDays(lateSince, 4),
      later: [],
      daysLate: inclusiveSpan(lateSince, today) - 1,
      basis: { kind: "starting-cycle" as const, cycleLength: 28 },
    },
  }),
  ...(ovulation && {
    estimates: {
      ovulation,
      cycleLength: 28,
      lutealStart: today,
      ...(laterOvulations && { later: laterOvulations }),
    },
  }),
});

export function ProductionCalendar({
  scene,
  taps = noTaps,
}: {
  readonly scene: CycleScene;
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  const [account] = useState(() => accountOf(scene, forecastOf(scene)));
  const history = useHistory(account);
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <Calendar account={account} history={history} />
    </ShellFrame>
  );
}
