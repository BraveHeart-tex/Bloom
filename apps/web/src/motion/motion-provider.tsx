import { MotionConfig, MotionGlobalConfig } from "motion/react";
import {
  type ReactNode,
  useInsertionEffect,
  useSyncExternalStore,
} from "react";
import { motionValues } from "./motion-values.ts";

const reducedMotion = "(prefers-reduced-motion: reduce)";

function onPreferenceChange(listener: () => void) {
  const preference = matchMedia(reducedMotion);
  preference.addEventListener("change", listener);
  return () => {
    preference.removeEventListener("change", listener);
  };
}

const prefersReducedMotion = () => matchMedia(reducedMotion).matches;

export function MotionProvider({ children }: { readonly children: ReactNode }) {
  const isReduced = useSyncExternalStore(
    onPreferenceChange,
    prefersReducedMotion,
  );
  useInsertionEffect(() => {
    MotionGlobalConfig.skipAnimations = isReduced;
  }, [isReduced]);
  return (
    <MotionConfig transition={motionValues.springs.small}>
      {children}
    </MotionConfig>
  );
}
