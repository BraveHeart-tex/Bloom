import { motion } from "motion/react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MotionProvider } from "../../src/motion/motion-provider";

const places = {
  start: { x: 0, opacity: 0.5 },
  end: { x: 100, opacity: 1 },
};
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
    const seen: { x: number; opacity: number }[] = [];
    const { x, opacity } = places[place];
    for (;;) {
      await new Promise(requestAnimationFrame);
      const now = {
        x: part.getBoundingClientRect().x - container.getBoundingClientRect().x,
        opacity: Number(getComputedStyle(part).opacity),
      };
      if (now.x === x && now.opacity === opacity) return seen;
      if (now.x !== places.start.x + places.end.x - x) seen.push(now);
    }
  };
}
