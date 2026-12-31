import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useState } from "react";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { InsightsTab } from "../tabs.tsx";
import { type RecordedPeriod, symptomDays, today } from "./history.ts";

export function accountOf(history: readonly RecordedPeriod[]) {
  const oldestFirst = history.toReversed();
  return accountWith({
    today,
    observations: symptomDays,
    periods: oldestFirst.map(({ start, end }) => ({
      start,
      ...(end && { end }),
    })),
    gaps: oldestFirst.flatMap(({ before }, index) =>
      before === "gap"
        ? [
            {
              kind: "between" as const,
              earlier: `synthetic-period-${String(index)}`,
              later: `synthetic-period-${String(index + 1)}`,
            },
          ]
        : [],
    ),
  });
}

const noTaps: readonly string[] = [];

export function BuiltHistory({
  history,
  taps = noTaps,
}: {
  readonly history: readonly RecordedPeriod[];
  readonly taps?: readonly string[];
}) {
  const [account] = useState(() => accountOf(history));
  useEffect(() => {
    const waiting = [...taps];
    const tapNext = () => {
      const button = [...document.querySelectorAll("button")].find(
        ({ ariaLabel, textContent }) =>
          waiting[0] !== undefined &&
          (ariaLabel ?? textContent).startsWith(waiting[0]),
      );
      if (!button) return;
      waiting.shift();
      if (waiting.length === 0) shown.disconnect();
      button.click();
    };
    const shown = new MutationObserver(tapNext);
    shown.observe(document.body, { childList: true, subtree: true });
    tapNext();
    return () => {
      shown.disconnect();
    };
  }, [taps]);
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      <InsightsTab account={account} />
    </ShellFrame>
  );
}
