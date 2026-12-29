import type { DraftDay } from "./draft-day.tsx";

const today = "2026-12-22";
const loggedDay = {
  day: "2026-12-03",
  period: { dates: "Dec 1 to 5" },
} as const;

export const empty: DraftDay = { day: today, open: "Flow" };

export const logged: DraftDay = {
  ...loggedDay,
  answers: {
    flow: "medium",
    spotting: "no-spotting-noticed",
    symptoms: { "cramps-pain": "moderate", headache: "unspecified" },
    mood: ["calm", "sad"],
    discharge: ["creamy"],
  },
};

export const fromToday: DraftDay = {
  day: today,
  open: "Symptoms",
  focusOpen: true,
  answers: { flow: "light" },
};

export const symptoms: DraftDay = {
  day: today,
  period: { dates: "Started Dec 21", note: "Last day not recorded yet." },
  open: "Symptoms",
  editing: "headache",
  answers: {
    flow: "medium",
    symptoms: {
      "cramps-pain": "moderate",
      headache: "mild",
      "breast-tenderness": "severe",
    },
  },
};

export const dischargeOne: DraftDay = {
  day: today,
  open: "Discharge",
  answers: { energy: "usual", discharge: ["creamy"] },
};

export const dischargeSeveral: DraftDay = {
  day: today,
  open: "Discharge",
  answers: {
    energy: "usual",
    discharge: ["watery", "stretchy-egg-white-like"],
  },
};

export const noneNoticed: DraftDay = {
  day: today,
  open: "Discharge",
  answers: { energy: "usual", discharge: ["none-noticed"] },
};

export const slow: DraftDay = {
  day: today,
  open: "Flow",
  answers: { flow: "light" },
  message: { kind: "slow" },
};

export const failed: DraftDay = {
  day: today,
  open: "Flow",
  answers: { flow: "light" },
  unsaved: "light",
  message: { kind: "failed", text: "Flow wasn’t saved" },
};

export const undo: DraftDay = {
  ...noneNoticed,
  message: { kind: "undo", text: "Discharge set to None noticed" },
};

export const future: DraftDay = {
  day: "2026-12-24",
  future: "You can log this day or record a period from December 24.",
};

const everything: DraftDay["answers"] = {
  flow: "heavy",
  spotting: "no-spotting-noticed",
  symptoms: {
    "cramps-pain": "severe",
    headache: "moderate",
    bloating: "mild",
    "breast-tenderness": "moderate",
  },
  mood: ["happy", "calm", "neutral", "irritable", "anxious", "sad"],
  energy: "usual",
  discharge: ["sticky", "creamy", "watery", "stretchy-egg-white-like"],
};

const fullDay = {
  day: "2026-12-16",
  period: { dates: "Started Dec 14", note: "Last day not recorded yet." },
  answers: everything,
} as const;

export const full: DraftDay = fullDay;

export const fullSymptoms: DraftDay = {
  ...fullDay,
  open: "Symptoms",
  editing: "breast-tenderness",
};

export const fullMood: DraftDay = { ...fullDay, open: "Mood" };

export const fullDischarge: DraftDay = { ...fullDay, open: "Discharge" };

export const fullFlow: DraftDay = { ...fullDay, open: "Flow" };

export const moodFromToday: DraftDay = { ...fromToday, open: "Mood" };

export const cardsSymptoms: DraftDay = {
  day: symptoms.day,
  period: { dates: "Started Dec 21", note: "Last day not recorded yet." },
  editing: "headache",
  answers: {
    flow: "medium",
    symptoms: {
      "cramps-pain": "moderate",
      headache: "mild",
      "breast-tenderness": "severe",
    },
  },
};
