import {
  BackOnFigure,
  BackWithBolt,
  BackWithMarks,
  LegOnFigure,
  LegWithBolt,
  LegWithMarks,
  SensitiveCrying,
  SensitiveTear,
  SensitiveWelling,
  SwingsArrows,
  SwingsPair,
  SwingsSplit,
} from "./draft-icons.tsx";

export const threeAcross = {
  moodLayout: "three",
  icons: {
    back: BackWithMarks,
    leg: LegWithMarks,
    sensitive: SensitiveTear,
    swings: SwingsSplit,
  },
} as const;

export const fourAcross = {
  moodLayout: "four",
  icons: {
    back: BackWithBolt,
    leg: LegWithBolt,
    sensitive: SensitiveWelling,
    swings: SwingsPair,
  },
} as const;

export const sideBySide = {
  moodLayout: "wide",
  icons: {
    back: BackOnFigure,
    leg: LegOnFigure,
    sensitive: SensitiveCrying,
    swings: SwingsArrows,
  },
} as const;

export const severalSymptoms = {
  symptoms: {
    "cramps-pain": "severe",
    "lower-back-pain": "moderate",
    "leg-pain": "mild",
    headache: "unspecified",
  },
  tapped: "lower-back-pain",
  startsAt: "symptoms",
} as const;

export const severalMoods = {
  moods: ["calm", "sensitive", "mood-swings"],
  startsAt: "mood",
} as const;
