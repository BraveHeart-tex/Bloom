import { MotionConfig, MotionGlobalConfig } from "motion/react";
import { type ReactNode, useInsertionEffect } from "react";
import { motionValues } from "./motion-values.ts";
import { useReducedMotion } from "./reduced-motion.ts";

export function MotionProvider({ children }: { readonly children: ReactNode }) {
  const isReduced = useReducedMotion();
  useInsertionEffect(() => {
    MotionGlobalConfig.skipAnimations = isReduced;
  }, [isReduced]);
  return (
    <MotionConfig transition={motionValues.springs.small}>
      {children}
    </MotionConfig>
  );
}
