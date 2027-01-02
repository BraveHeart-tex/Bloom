import { useSyncExternalStore } from "react";

const reducedMotion = "(prefers-reduced-motion: reduce)";

function onPreferenceChange(listener: () => void) {
  const preference = matchMedia(reducedMotion);
  preference.addEventListener("change", listener);
  return () => {
    preference.removeEventListener("change", listener);
  };
}

const prefersReducedMotion = () => matchMedia(reducedMotion).matches;

export function useReducedMotion() {
  return useSyncExternalStore(onPreferenceChange, prefersReducedMotion);
}
