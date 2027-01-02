import {
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useTransform,
} from "motion/react";
import { Component, type ReactNode, useRef } from "react";
import { cn } from "cn";
import { motionValues } from "./motion-values.ts";

const { springs } = motionValues;
type Speed = keyof typeof springs;

/** CONSTRAINT: without `onUpdate` the library gives opacity and transform to WebKit's animation clock, which can run behind the page's clock, so they start late and out of step with heights. */
export const inStep = { onUpdate: () => undefined };

interface ChangeProps {
  readonly measure: () => number;
  readonly onChanged: (before: number) => void;
}

class Change extends Component<ChangeProps> {
  override getSnapshotBeforeUpdate() {
    return this.props.measure();
  }

  override componentDidUpdate(
    _props: ChangeProps,
    _state: unknown,
    before: number,
  ) {
    this.props.onChanged(before);
  }

  override render() {
    return null;
  }
}

export function FollowingHeight({
  speed = "small",
  className,
  contentClassName,
  children,
}: {
  readonly speed?: Speed;
  readonly className?: string;
  readonly contentClassName?: string;
  readonly children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const goal = useRef<number>(undefined);
  const height = useMotionValue<number | "auto">("auto");
  const clipPath = useTransform(height, (now) =>
    now === "auto" ? "none" : "inset(-1rem -1rem 0)",
  );
  return (
    <motion.div
      ref={box}
      className={cn("relative", className)}
      style={{ height, clipPath }}
    >
      <div ref={content} className={contentClassName}>
        {children}
      </div>
      <Change
        measure={() => box.current?.offsetHeight ?? 0}
        onChanged={(before) => {
          const end = content.current?.offsetHeight ?? 0;
          if (end === (goal.current ?? before)) return;
          goal.current = end;
          if (height.get() === "auto") height.jump(before);
          animate<number | "auto">(height, end, {
            ...springs[speed],
            onComplete: () => {
              goal.current = undefined;
              height.jump("auto");
            },
          });
        }}
      />
    </motion.div>
  );
}

export function Fading({
  speed = "small",
  leavingSpeed = speed,
  className,
  children,
}: {
  readonly speed?: Speed;
  readonly leavingSpeed?: Speed;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const isPresent = useIsPresent();
  const box = useRef<HTMLDivElement>(null);
  return (
    <>
      <motion.div
        {...inStep}
        ref={box}
        inert={!isPresent}
        aria-hidden={!isPresent || undefined}
        className={cn(className, !isPresent && "absolute inset-x-0")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: springs[leavingSpeed] }}
        transition={springs[speed]}
      >
        {children}
      </motion.div>
      <Change
        measure={() => box.current?.offsetTop ?? 0}
        onChanged={(before) => {
          if (box.current)
            box.current.style.top = isPresent ? "" : `${String(before)}px`;
        }}
      />
    </>
  );
}
