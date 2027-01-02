export interface Spring {
  readonly seconds: number;
  readonly bounce: number;
}

const resting = {
  shift: 0,
  x: 0,
  y: 0,
  scale: 1,
  opacity: 1,
  height: 0,
  circleX: 0,
  circleY: 0,
  radius: 0,
};

type Prop = keyof typeof resting;
type Values = Partial<Record<Prop, number>>;
interface Moving {
  readonly value: number;
  readonly velocity: number;
}
export type Motion = Partial<Record<Prop, Moving>>;

interface Course extends Moving {
  readonly to: number;
  readonly spring: Spring;
}
interface Run {
  readonly animation: Animation;
  readonly courses: Partial<Record<Prop, Course>>;
}

const runs = new WeakMap<Element, Run>();
const props = Object.keys(resting) as Prop[];
const framesPerSecond = 60;
const longest = 4;

function at({ value, velocity, to, spring }: Course, seconds: number): Moving {
  const frequency = (2 * Math.PI) / (Math.max(spring.seconds, 0.01) * 1.2);
  const damping = 1 - spring.bounce;
  const offset = value - to;
  const decay = Math.exp(-damping * frequency * seconds);
  if (damping >= 1) {
    const slope = velocity + frequency * offset;
    return {
      value: to + (offset + slope * seconds) * decay,
      velocity: (slope - frequency * (offset + slope * seconds)) * decay,
    };
  }
  const wave = frequency * Math.sqrt(1 - damping ** 2);
  const lead = (velocity + damping * frequency * offset) / wave;
  const cos = Math.cos(wave * seconds);
  const sin = Math.sin(wave * seconds);
  const swing = offset * cos + lead * sin;
  return {
    value: to + swing * decay,
    velocity:
      (wave * (lead * cos - offset * sin) - damping * frequency * swing) *
      decay,
  };
}

function settledAfter(course: Course) {
  const reach = Math.max(Math.abs(course.value - course.to), 0.001);
  for (let frame = 1; frame < longest * framesPerSecond; frame += 1) {
    const { value, velocity } = at(course, frame / framesPerSecond);
    if (
      Math.abs(value - course.to) < reach / 500 &&
      Math.abs(velocity) < reach / 20
    )
      return frame;
  }
  return longest * framesPerSecond;
}

function keyframe(values: Values): Keyframe {
  const { shift = 0, x = 0, y = 0, scale = 1, opacity, height } = values;
  const moves = [values.shift, values.x, values.y, values.scale].some(
    (value) => value !== undefined,
  );
  const { circleX = 0, circleY = 0, radius } = values;
  return {
    ...(radius !== undefined && {
      clipPath: `circle(${String(Math.max(radius, 0))}px at ${String(circleX)}px ${String(circleY)}px)`,
    }),
    ...(moves && {
      transform: `translateX(${String(shift)}%) translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})`,
    }),
    ...(opacity !== undefined && {
      opacity: Math.min(Math.max(opacity, 0), 1),
    }),
    ...(height !== undefined && { height: `${String(height)}px` }),
  };
}

export function motionOf(element: Element): Motion {
  const run = runs.get(element);
  if (!run) return {};
  const seconds = Number(run.animation.currentTime ?? 0) / 1000;
  return Object.fromEntries(
    Object.entries(run.courses).map(([prop, course]) => [
      prop,
      at(course, seconds),
    ]),
  );
}

export function stop(element: Element) {
  runs.get(element)?.animation.cancel();
  runs.delete(element);
}

export const still = (values: Values): Motion =>
  Object.fromEntries(
    Object.entries(values).map(([prop, value]) => [
      prop,
      { value, velocity: 0 },
    ]),
  );

export async function springTo(
  element: HTMLElement,
  to: Values,
  springs: Spring | Partial<Record<Prop, Spring>>,
  { from = {}, holds = false }: { from?: Motion; holds?: boolean } = {},
): Promise<boolean> {
  const moving = { ...from, ...motionOf(element) };
  const courses: Partial<Record<Prop, Course>> = {};
  for (const prop of props) {
    const target = to[prop];
    if (target === undefined) continue;
    const spring = "bounce" in springs ? springs : springs[prop];
    if (!spring) continue;
    courses[prop] = {
      ...(moving[prop] ?? { value: resting[prop], velocity: 0 }),
      to: target,
      spring,
    };
  }
  const frames = Math.max(...Object.values(courses).map(settledAfter));
  const keyframes = Array.from({ length: frames + 1 }, (_, frame) =>
    keyframe(
      Object.fromEntries(
        Object.entries(courses).map(([prop, course]) => [
          prop,
          frame === frames
            ? course.to
            : at(course, frame / framesPerSecond).value,
        ]),
      ),
    ),
  );
  const animation = element.animate(keyframes, {
    duration: (frames / framesPerSecond) * 1000,
    fill: "both",
  });
  runs.get(element)?.animation.cancel();
  runs.set(element, { animation, courses });
  try {
    await animation.finished;
  } catch {
    return false;
  }
  if (runs.get(element)?.animation !== animation) return false;
  if (!holds) stop(element);
  return true;
}

export function easingOf(spring: Spring): { easing: string; seconds: number } {
  const course = { value: 0, velocity: 0, to: 1, spring };
  const frames = settledAfter(course);
  const points = Array.from({ length: frames + 1 }, (_, frame) =>
    frame === frames
      ? "1"
      : at(course, frame / framesPerSecond).value.toFixed(4),
  );
  return {
    easing: `linear(${points.join(", ")})`,
    seconds: frames / framesPerSecond,
  };
}
