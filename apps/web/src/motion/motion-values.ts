const spring = (visualDuration: number, bounce = 0) =>
  ({ type: "spring", visualDuration, bounce }) as const;

export const motionValues = {
  springs: {
    small: spring(0.26),
    medium: spring(0.34),
    large: spring(0.38),
    "fade-out": spring(0.1),
    control: spring(0.26, 0.3),
  },
  tabRise: 8,
  messageDrop: -12,
  todayUnderSettings: { left: "24%", scale: 0.975, dim: 0.1 },
} as const;
