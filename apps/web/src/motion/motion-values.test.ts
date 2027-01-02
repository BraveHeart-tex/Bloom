import { spring as librarySpring } from "motion";
import { describe, expect, test } from "vitest";
import appCss from "../app/app.css?raw";
import { motionValues } from "./motion-values.ts";

const { springs } = motionValues;
type Spring = (typeof springs)[keyof typeof springs];

const framesPerSecond = 60;

function approvedSpring({ visualDuration, bounce }: Spring) {
  const frequency = (2 * Math.PI) / (1.2 * visualDuration);
  const damping = 1 - bounce;
  const wave = frequency * Math.sqrt(1 - damping ** 2);
  return (seconds: number) => {
    const decay = Math.exp(-damping * frequency * seconds);
    if (damping === 1)
      return {
        value: 1 - (1 + frequency * seconds) * decay,
        velocity: frequency ** 2 * seconds * decay,
      };
    const sin = Math.sin(wave * seconds);
    const lead = (damping * frequency) / wave;
    return {
      value: 1 - (Math.cos(wave * seconds) + lead * sin) * decay,
      velocity: (frequency ** 2 / wave) * sin * decay,
    };
  };
}

function approvedCurve(spring: Spring) {
  const at = approvedSpring(spring);
  const points = ["0"];
  for (let frame = 1; ; frame += 1) {
    const { value, velocity } = at(frame / framesPerSecond);
    if (Math.abs(value - 1) < 1 / 500 && Math.abs(velocity) < 1 / 20) {
      return {
        easing: `linear(${[...points, "1"].join(", ")})`,
        duration: `${String(Math.round((frame / framesPerSecond) * 1000))}ms`,
      };
    }
    points.push(String(Number(value.toFixed(4))));
  }
}

const cssValue = (name: string) =>
  new RegExp(`^\\s*${name}:\\s*(?<value>[^;]+);`, "m")
    .exec(appCss)
    ?.groups?.value?.replace(/\s+/g, " ")
    .replace("( ", "(")
    .replace(" )", ")");

test("the config holds the values approved on #397", () => {
  const spring = (visualDuration: number, bounce = 0) => ({
    type: "spring",
    visualDuration,
    bounce,
  });
  expect(motionValues).toEqual({
    springs: {
      small: spring(0.26),
      medium: spring(0.34),
      large: spring(0.38),
      "fade-out": spring(0.1),
      control: spring(0.26, 0.3),
    },
    tabRise: 8,
    messageDrop: -12,
    todayUnderSettings: { left: "24%", scale: 0.975, dim: 0.1 },
  });
});

describe.each(Object.entries(springs))("the %s spring", (name, spring) => {
  test("moves in the library as the approved formula says", () => {
    const at = approvedSpring(spring);
    const moving = librarySpring({ ...spring, keyframes: [0, 1] });
    for (let frame = 0; frame < framesPerSecond; frame += 1) {
      const seconds = frame / framesPerSecond;
      expect(moving.next(seconds * 1000).value).toBeCloseTo(
        at(seconds).value,
        2,
      );
    }
  });

  test("has the same curve and time in app.css", () => {
    const { easing, duration } = approvedCurve(spring);
    expect(cssValue(`--ease-${name}`)).toBe(easing);
    expect(cssValue(`--transition-duration-${name}`)).toBe(duration);
  });
});

test("a CSS transition with no timing of its own moves with the small spring", () => {
  expect(cssValue("--default-transition-duration")).toBe(
    "var(--transition-duration-small)",
  );
  expect(cssValue("--default-transition-timing-function")).toBe(
    "var(--ease-small)",
  );
});
