import { useIsPresent } from "motion/react";
import { type RefObject, useLayoutEffect, useState } from "react";

export function useOutgoingScreen(ref: RefObject<HTMLDivElement | null>) {
  const isLeaving = !useIsPresent();
  const [leftAt, setLeftAt] = useState<number>();
  if (isLeaving !== (leftAt !== undefined))
    setLeftAt(
      isLeaving ? Math.max(document.documentElement.scrollTop, 0) : undefined,
    );

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = leftAt ?? 0;
  }, [ref, leftAt]);

  return {
    isLeaving,
    contentStyle: isLeaving
      ? { minHeight: `calc(100dvh + ${String(leftAt ?? 0)}px)` }
      : undefined,
  };
}
