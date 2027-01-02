import { useSyncExternalStore } from "react";
import type { Spring } from "./springs.ts";

export const settings = {
  "Tab: appear": { value: 0.26, step: 0.02, unit: "s", group: "Tabs" },
  "Tab: fade out": { value: 0.1, step: 0.02, unit: "s", group: "Tabs" },
  "Tab: rise": { value: 8, step: 2, unit: "px", group: "Tabs" },
  "Pill: slide": { value: 0.26, step: 0.02, unit: "s", group: "Tabs" },
  "Push: slide": { value: 0.38, step: 0.02, unit: "s", group: "Settings" },
  "Push: Today moves": { value: 24, step: 4, unit: "%", group: "Settings" },
  "Push: Today shrinks": {
    value: 2.5,
    step: 0.5,
    unit: "%",
    group: "Settings",
  },
  "Push: Today dims": { value: 10, step: 2, unit: "%", group: "Settings" },
  "Month: slide": { value: 0.34, step: 0.02, unit: "s", group: "Calendar" },
  "Day marker: slide": {
    value: 0.26,
    step: 0.02,
    unit: "s",
    group: "Calendar",
  },
  "Below calendar: fade": {
    value: 0.26,
    step: 0.02,
    unit: "s",
    group: "Calendar",
  },
  "Sheet: open": { value: 0.38, step: 0.02, unit: "s", group: "Sheets" },
  "Sheet: close": { value: 0.26, step: 0.02, unit: "s", group: "Sheets" },
  "Methods: open": { value: 0.34, step: 0.02, unit: "s", group: "Sheets" },
  "Alert: enter": { value: 0.34, step: 0.02, unit: "s", group: "Small" },
  "Control: settle": { value: 0.26, step: 0.02, unit: "s", group: "Small" },
  "Control: bounce": { value: 30, step: 5, unit: "%", group: "Small" },
} as const;

export type Setting = keyof typeof settings;
export const settingNames = Object.keys(settings) as Setting[];

interface Tuning {
  readonly values: Readonly<Record<Setting, number>>;
  readonly isSlow: boolean;
  readonly isInstant: boolean;
  readonly lastBack: string;
}

const starting: Tuning = {
  values: Object.fromEntries(
    settingNames.map((name) => [name, settings[name].value]),
  ) as Record<Setting, number>,
  isSlow: false,
  isInstant: false,
  lastBack: "Go back once to see what the browser reports.",
};

let tuning = starting;
const listeners = new Set<() => void>();

export function tune(change: Partial<Tuning>) {
  tuning = { ...tuning, ...change };
  listeners.forEach((listener) => {
    listener();
  });
}

export function resetTuning() {
  tune({ values: starting.values, isSlow: false, isInstant: false });
}

export const useTuning = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => tuning,
  );

export const valueOf = (name: Setting) => tuning.values[name];

const slowdown = 5;

export function springOf(name: Setting, bounce = 0): Spring {
  return {
    seconds: valueOf(name) * (tuning.isSlow ? slowdown : 1),
    bounce,
  };
}

export const isInstant = () =>
  tuning.isInstant || matchMedia("(prefers-reduced-motion: reduce)").matches;
