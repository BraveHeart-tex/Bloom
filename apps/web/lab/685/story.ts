import type { CalendarDate } from "@bloom/domain";
import { date } from "../fixtures.ts";

export interface Answer {
  readonly result?: string;
  readonly detail?: string;
  readonly text: readonly string[];
}

export interface Span {
  readonly from: CalendarDate;
  readonly to: CalendarDate;
}

type RowName = "Cycle phase" | "Ovulation" | "Fertile window";

export interface Row {
  readonly name: RowName;
  readonly value: string;
  readonly answer: Answer;
  readonly span?: Span;
}

export interface Scene {
  readonly today: CalendarDate;
  readonly start: CalendarDate;
  readonly end?: CalendarDate;
  readonly may: Span;
  readonly words: string;
  readonly isOneDay?: boolean;
  readonly isPassed?: boolean;
  readonly explanation: Answer;
  readonly rows?: readonly Row[];
}

const lastLine = "This is an estimate, not a tested forecast.";
const recordedBasis =
  "Based on your 5 recorded cycles from the past 6 months: average 29 days, shortest 27, longest 33.";

const fromRecorded: Answer = {
  text: [
    recordedBasis,
    "The window covers your shortest to longest cycle, and at least 4 days either side of the average, because even regular cycles vary.",
    lastLine,
  ],
};

const latest = { start: date("2026-11-26"), end: date("2026-11-30") };

const recordedMay = {
  may: { from: date("2026-12-21"), to: date("2026-12-29") },
  words: "December 21 to 29",
  explanation: fromRecorded,
};

export const starting: Scene = {
  today: date("2026-12-08"),
  ...latest,
  may: { from: date("2026-12-20"), to: date("2026-12-28") },
  words: "December 20 to 28",
  explanation: {
    text: [
      "Bloom doesn’t have a full cycle from your history yet, so this assumes a 28-day cycle, a common length, counted from your last period start.",
      "The window runs 4 days either side, because even regular cycles vary. Once you’ve recorded two periods in a row, Bloom uses your own cycles instead.",
      lastLine,
    ],
  },
};

export const setLength: Scene = {
  today: date("2026-07-18"),
  start: date("2026-06-24"),
  end: date("2026-06-28"),
  may: { from: date("2026-07-22"), to: date("2026-07-22") },
  words: "July 22",
  isOneDay: true,
  explanation: {
    text: [
      "Based on the 28 days you set as your cycle length, counted from your last period start.",
      "You can change it in Settings.",
      lastLine,
    ],
  },
};

export const recorded: Scene = {
  today: date("2026-12-08"),
  ...latest,
  ...recordedMay,
};

export const noLastDay: Scene = {
  today: date("2026-12-18"),
  start: latest.start,
  ...recordedMay,
};

export const noLastDayPassed: Scene = {
  ...noLastDay,
  today: date("2026-12-30"),
  isPassed: true,
};

const ovulationSpan = { from: date("2026-12-05"), to: date("2026-12-19") };
const fertileSpan = { from: date("2026-11-30"), to: date("2026-12-19") };
const changeSpan = { from: date("2026-12-06"), to: date("2026-12-20") };

const phaseText = [
  recordedBasis,
  "The follicular phase runs from the first day of your period through ovulation; the luteal phase runs from the day after ovulation until your next period. Bloom uses its ovulation estimate, 14 days before your next period may start, so the change could come anywhere from December 6 to December 20.",
  "This is a calendar estimate: it doesn’t measure your hormones and can’t tell you how you’ll feel.",
];
const ovulationText = [
  recordedBasis,
  "Ovulation usually happens 10 to 16 days before a period starts; Bloom counts 14 days back from your average. The range covers 10 to 16 days back from your shortest to longest cycle.",
  "This is a calendar estimate: it can’t tell you whether or when you ovulate.",
];
const fertileText = [
  recordedBasis,
  "The fertile window is the 5 days before ovulation and the day of ovulation. This estimate runs from 5 days before the earliest estimated ovulation date to the latest.",
  "Ovulation timing varies, even in regular cycles, so don’t use this estimate to prevent pregnancy.",
];

export const more: Scene = {
  ...recorded,
  rows: [
    {
      name: "Cycle phase",
      value: "Follicular",
      span: changeSpan,
      answer: {
        result: "Estimated phase: follicular",
        detail: "Your luteal phase may start around December 12",
        text: phaseText,
      },
    },
    {
      name: "Ovulation",
      value: "Around Dec 11",
      span: ovulationSpan,
      answer: {
        result: "Estimated ovulation: around December 11",
        detail: "Could be December 5 to 19",
        text: ovulationText,
      },
    },
    {
      name: "Fertile window",
      value: "Nov 30 to Dec 19",
      span: fertileSpan,
      answer: {
        result: "Fertile-window estimate: November 30 to December 19",
        text: fertileText,
      },
    },
  ],
};

export const morePassed: Scene = {
  ...recorded,
  today: date("2026-12-30"),
  isPassed: true,
  rows: [
    {
      name: "Cycle phase",
      value: "Luteal",
      span: changeSpan,
      answer: {
        result: "Estimated phase: luteal",
        detail:
          "Your period window has passed. This estimate updates when you record a period.",
        text: phaseText,
      },
    },
    {
      name: "Ovulation",
      value: "Was around Dec 11",
      span: ovulationSpan,
      answer: {
        result: "Estimated ovulation was around December 11",
        text: ovulationText,
      },
    },
    {
      name: "Fertile window",
      value: "Was Nov 30 to Dec 19",
      span: fertileSpan,
      answer: {
        result: "Fertile-window estimate was November 30 to December 19",
        text: fertileText,
      },
    },
  ],
};

const varies: Answer = {
  text: [
    "Your recent cycles vary by more than 9 days, or include one shorter than 24 or longer than 38 days. A calendar estimate can’t follow that, so Bloom doesn’t show one.",
  ],
};

export const moreWithout: Scene = {
  ...recorded,
  may: { from: date("2026-12-20"), to: date("2026-12-31") },
  words: "December 20 to 31",
  rows: (["Cycle phase", "Ovulation", "Fertile window"] as const).map(
    (name) => ({ name, value: "No estimate", answer: varies }),
  ),
};
