import type { DayLook } from "./draft-calendar.tsx";

export const tucked: DayLook = {
  grid: "gap-y-3.5 pb-2",
  day: "h-12",
  band: "inset-y-auto top-0 h-8",
  today: "top-0 size-8",
  number: "h-8",
  markers: "mt-0.5 h-3.5",
};

export const inside: DayLook = {
  grid: "gap-y-1.5 pb-2",
  day: "h-14",
  band: "inset-y-0.5",
  today: "inset-y-1 w-10",
  number: "mt-2 h-6",
  markers: "h-3.5",
  markersOnFill: "[&_svg]:fill-primary-foreground",
};

export const weekLines: DayLook = {
  grid: "gap-y-2 pb-1",
  day: "h-14",
  band: "inset-y-auto top-0.5 h-9",
  today: "top-0.5 size-9",
  number: "mt-0.5 h-9",
  markers: "mt-0.5 h-3.5",
  weekLine: "-top-1",
};
