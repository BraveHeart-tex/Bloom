import { webRoutes } from "@bloom/contracts/web-routes";
import { accountWith, date } from "../../lab/fixtures.ts";
import { showLab } from "../../lab/lab.tsx";
import { tickets } from "../../lab/registry.ts";
import { ShellFrame } from "../../lab/shell-frame.tsx";
import { TodayTab } from "../../lab/tabs.tsx";

declare global {
  interface Window {
    labTicketTitles: Record<string, string>;
    syntheticFramesByDirection?: Record<string, Record<string, string>>;
  }
}

const direction = (letter: string) => ({
  letter,
  name: `Name ${letter}`,
  pitch: `Pitch ${letter}`,
  tradeOffs: `cost ${letter}`,
  frames: { [`1·${letter}-Draft-empty`]: () => <h1>Draft {letter}</h1> },
});

const fromMarkup = (markup: string) => () => (
  <div
    className="min-h-dvh bg-card"
    dangerouslySetInnerHTML={{ __html: markup }}
  />
);

const noEstimate = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-10-03"), end: date("2026-10-07") }],
  gaps: [{ kind: "after-latest", latest: "synthetic-period-1" }],
  noEstimate: "incomplete-history",
});

const testTickets = {
  ...tickets,
  1: { title: "Synthetic ticket", directions: ["A", "B", "C"].map(direction) },
  2: {
    title: "Synthetic frames",
    directions: Object.entries(window.syntheticFramesByDirection ?? {}).map(
      ([letter, frames]) => ({
        ...direction(letter),
        frames: Object.fromEntries(
          Object.entries(frames).map(([id, markup]) => [
            id,
            fromMarkup(markup),
          ]),
        ),
      }),
    ),
  },
  3: {
    title: "States the released app cannot reach",
    directions: [
      {
        ...direction("A"),
        frames: {
          "3·A-Today-unavailable": () => (
            <ShellFrame account={noEstimate} path={webRoutes.today}>
              <TodayTab account={noEstimate} />
            </ShellFrame>
          ),
        },
      },
    ],
  },
};
window.labTicketTitles = Object.fromEntries(
  Object.entries(testTickets).map(([id, ticket]) => [id, ticket.title]),
);
showLab(testTickets);
