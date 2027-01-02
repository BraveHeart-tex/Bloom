import { motion } from "motion/react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MotionProvider } from "../../src/motion/motion-provider";

const places = {
  start: { x: 0, opacity: 0.5 },
  end: { x: 100, opacity: 1 },
};
const longestMove = 240;
type Place = keyof typeof places;

export function showMovingPart() {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const show = (place: Place) => {
    flushSync(() => {
      root.render(
        <MotionProvider>
          <motion.p initial={places.start} animate={places[place]}>
            Moving part
          </motion.p>
        </MotionProvider>,
      );
    });
  };

  return async (place: Place) => {
    show(place);
    const part = container.querySelector("p");
    if (!part) throw new Error("The moving part did not render");
    const isAt = (now: typeof places.end, { x, opacity }: typeof places.end) =>
      Math.abs(now.x - x) < 0.01 && Math.abs(now.opacity - opacity) < 0.001;
    const other = places[place === "end" ? "start" : "end"];
    const seen: (typeof places.end)[] = [];
    for (let frame = 0; frame < longestMove; frame += 1) {
      await new Promise(requestAnimationFrame);
      const { transform, opacity } = getComputedStyle(part);
      const now = {
        x: new DOMMatrix(transform).m41,
        opacity: Number(opacity),
      };
      if (isAt(now, places[place])) return seen;
      if (!isAt(now, other)) seen.push(now);
    }
    throw new Error(`No arrival at the ${place}: ${JSON.stringify(seen)}`);
  };
}
