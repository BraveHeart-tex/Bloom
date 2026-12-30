import { showLab } from "../../lab/lab.tsx";
import { tickets } from "../../lab/registry.ts";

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
};
window.labTicketTitles = Object.fromEntries(
  Object.entries(testTickets).map(([id, ticket]) => [id, ticket.title]),
);
showLab(testTickets);
