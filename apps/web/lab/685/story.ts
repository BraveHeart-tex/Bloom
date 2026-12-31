import type { CalendarDate } from "@bloom/domain";
import { date } from "../fixtures.ts";

interface Answer {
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

const mayDiffer = "Your period may still start earlier or later.";

const fromRecorded: Answer = {
  text: [
    "Your 5 cycles from the past 6 months averaged 29 days. The shortest was 27 and the longest was 33.",
    "The dates cover all of these, and at least 4 days either side of the average.",
    mayDiffer,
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
      "Bloom doesn’t have a full cycle from you yet, so this assumes 28 days, a common length. The dates cover 4 days either side.",
      "Once you’ve recorded two periods in a row, Bloom uses your own cycles.",
      mayDiffer,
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
      "This uses the 28-day cycle you set in Settings, counted from the start of your last period.",
      mayDiffer,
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

const ownCycles = "your 5 recorded cycles";
const startingCycle = "a 28-day cycle for now";

const ovulationText = (basis: string) => [
  `Ovulation usually happens 10 to 16 days before a period. Using ${basis}, Bloom counts back 14 days from when your next one may start.`,
  "A calendar can’t tell you if or when you ovulate.",
];
const fertileText = (basis: string) => [
  `The fertile window is the 5 days before ovulation and the day itself. These dates span longer because Bloom can only estimate when you ovulate, using ${basis}.`,
  "Ovulation varies, even in regular cycles, so don’t use this to prevent pregnancy.",
];
const phaseText = (change: string, basis = ownCycles) => [
  "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period.",
  `Based on ${basis}, the change ${change}.`,
  "A calendar can’t measure your hormones or tell you how you’ll feel.",
];

const luteal = {
  name: "Cycle phase",
  value: "Luteal",
  answer: {
    result: "You may be in your luteal phase",
    detail: "Since around December 12",
    text: phaseText("could have come anywhere from December 6 to 20"),
  },
} as const;
const ovulationPassed = {
  name: "Ovulation",
  value: "Was around Dec 11",
  answer: {
    result: "Your estimate was around December 11",
    text: ovulationText(ownCycles),
  },
} as const;
const fertilePassed = {
  name: "Fertile window",
  value: "Was Nov 30 to Dec 19",
  answer: {
    result: "Your estimate was November 30 to December 19",
    text: fertileText(ownCycles),
  },
} as const;

export const more: Scene = {
  ...recorded,
  rows: [
    {
      name: "Cycle phase",
      value: "Follicular",
      answer: {
        result: "You may be in your follicular phase",
        detail: "Your luteal phase may start around December 12",
        text: phaseText("could come anywhere from December 6 to 20"),
      },
    },
    {
      name: "Ovulation",
      value: "Around Dec 11",
      answer: {
        result: "Around December 11",
        detail: "Could be December 5 to 19",
        text: ovulationText(ownCycles),
      },
    },
    {
      name: "Fertile window",
      value: "Nov 30 to Dec 19",
      answer: {
        result: "May be November 30 to December 19",
        text: fertileText(ownCycles),
      },
    },
  ],
};

export const moreStarting: Scene = {
  ...starting,
  rows: [
    {
      name: "Cycle phase",
      value: "Follicular",
      answer: {
        result: "You may be in your follicular phase",
        detail: "Your luteal phase may start around December 11",
        text: phaseText(
          "could come anywhere from December 5 to 19",
          startingCycle,
        ),
      },
    },
    {
      name: "Ovulation",
      value: "Around Dec 10",
      answer: {
        result: "Around December 10",
        detail: "Could be December 4 to 18",
        text: ovulationText(startingCycle),
      },
    },
    {
      name: "Fertile window",
      value: "Nov 29 to Dec 18",
      answer: {
        result: "May be November 29 to December 18",
        text: fertileText(startingCycle),
      },
    },
  ],
};

export const moreLuteal: Scene = {
  ...recorded,
  today: date("2026-12-20"),
  rows: [luteal, ovulationPassed, fertilePassed],
};

export const morePassed: Scene = {
  ...recorded,
  today: date("2026-12-30"),
  isPassed: true,
  rows: [
    {
      ...luteal,
      answer: {
        ...luteal.answer,
        detail: "This updates when you record a period.",
      },
    },
    ovulationPassed,
    fertilePassed,
  ],
};

const without = (text: readonly string[]) =>
  (["Cycle phase", "Ovulation", "Fertile window"] as const).map((name) => ({
    name,
    value: "No estimate",
    answer: { text },
  }));

export const moreWithout: Scene = {
  ...recorded,
  may: { from: date("2026-12-20"), to: date("2026-12-31") },
  words: "December 20 to 31",
  rows: without([
    "Your recent cycles vary too much for a calendar estimate.",
    "They differ by more than 9 days, or one was shorter than 24 or longer than 38 days.",
  ]),
};

export const moreNotAnswered: Scene = {
  ...recorded,
  rows: without([
    "To see this estimate, choose whether you use hormonal contraception in Settings.",
  ]),
};
