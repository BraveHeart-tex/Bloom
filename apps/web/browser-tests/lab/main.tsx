import { showLab } from "../../lab/lab.tsx";
import { tickets } from "../../lab/registry.ts";

const direction = (letter: string) => ({
  letter,
  name: `Name ${letter}`,
  pitch: `Pitch ${letter}`,
  tradeOffs: `cost ${letter}`,
  frames: { [`1·${letter}-Draft-empty`]: () => <h1>Draft {letter}</h1> },
});

showLab({
  ...tickets,
  1: { title: "Synthetic ticket", directions: ["A", "B", "C"].map(direction) },
});
