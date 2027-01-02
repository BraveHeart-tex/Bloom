import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  useIsPresent,
} from "motion/react";
import { Fragment, type ReactElement, useState } from "react";
import { motionValues } from "../motion/motion-values.ts";
import { useReducedMotion } from "../motion/reduced-motion.ts";

const { springs, messageDrop } = motionValues;

export function MessagePresence({
  children,
}: {
  readonly children: ReactElement | false | "" | null | undefined;
}) {
  const message = children ? (children.key ?? "") : undefined;
  // CONSTRAINT: a message that returns while it leaves needs a new element, or it is not announced again.
  const [shown, setShown] = useState({ message, appearance: 0 });
  if (shown.message !== message)
    setShown({ message, appearance: shown.appearance + 1 });
  return (
    <AnimatePresence>
      {children && <Fragment key={shown.appearance}>{children}</Fragment>}
    </AnimatePresence>
  );
}

export function MovingMessage(
  props: Pick<
    HTMLMotionProps<"div">,
    "role" | "className" | "style" | "ref" | "children"
  >,
) {
  const isLeaving = !useIsPresent();
  const isReduced = useReducedMotion();
  return (
    <motion.div
      hidden={isLeaving && isReduced}
      initial={{ opacity: 0, y: messageDrop }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: springs.small }}
      transition={springs.medium}
      {...props}
    />
  );
}
