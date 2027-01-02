import { useIsPresent } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

export function useOutgoingScreen() {
  const isLeaving = !useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  const [leftAt, setLeftAt] = useState<number>();
  if (isLeaving !== (leftAt !== undefined))
    setLeftAt(
      isLeaving ? Math.max(document.documentElement.scrollTop, 0) : undefined,
    );

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = leftAt ?? 0;
  }, [leftAt]);

  return {
    ref,
    isLeaving,
    contentStyle: isLeaving
      ? { minHeight: `calc(100dvh + ${String(leftAt ?? 0)}px)` }
      : undefined,
  };
}
