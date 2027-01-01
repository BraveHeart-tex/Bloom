import { addDays, type CalendarDate, inclusiveSpan } from "@bloom/domain";
import { dateRange, daysText, monthDay } from "../../src/app/dates.ts";
import { date } from "../fixtures.ts";

type RowName = "Cycle phase" | "Ovulation" | "Fertile window";

interface Answer {
  readonly result?: string;
  readonly detail?: string;
  readonly text: readonly string[];
}

export interface Row {
  readonly name: RowName;
  readonly value: string;
  readonly answer: Answer;
}

interface Story {
  readonly today: CalendarDate;
  readonly end?: CalendarDate;
  readonly cycle?: number;
  readonly explanation?: readonly string[];
  readonly isAnswered?: boolean;
  readonly isContraceptionSet?: boolean;
}

export type Scene = ReturnType<typeof sceneOf>;

const start = date("2026-12-03");
const end = date("2026-12-07");
const periodDays = 5;
const cyclesVary = "Cycles vary, so your period may come earlier or later.";

const fromRecorded = [
  "Your 5 cycles from the past 6 months averaged 29 days, so Bloom counts 29 days from the start of your last period.",
  cyclesVary,
];

function rowsOf(
  today: CalendarDate,
  cycle: number,
  isContraceptionSet: boolean,
): readonly Row[] {
  if (cycle < 24 || cycle > 38) {
    const answer = {
      text: [
        `This estimate works for cycles of 24 to 38 days. Yours is ${String(cycle)}.`,
      ],
    };
    return (["Cycle phase", "Ovulation", "Fertile window"] as const).map(
      (name) => ({ name, value: "No estimate", answer }),
    );
  }
  const pointer = isContraceptionSet
    ? []
    : ["Using hormonal contraception? Turn it on in Settings."];
  const ownOvulation = addDays(start, cycle - 14);
  const isLuteal = today > ownOvulation;
  const ovulation = isLuteal ? addDays(ownOvulation, cycle) : ownOvulation;
  const fertile = [addDays(ovulation, -5), ovulation] as const;
  const change = monthDay(addDays(ownOvulation, 1));
  const phase = isLuteal ? "Luteal phase" : "Follicular phase";
  return [
    {
      name: "Cycle phase",
      value: phase,
      answer: {
        result: phase,
        detail: isLuteal
          ? `Since around ${change}`
          : `Luteal phase starts around ${change}`,
        text: [
          "Your follicular phase runs from the start of your period through ovulation. Your luteal phase follows, until your next period.",
          "Cycles vary, so the change can come earlier or later.",
          ...pointer,
        ],
      },
    },
    {
      name: "Ovulation",
      value: `Around ${monthDay(ovulation, "short")}`,
      answer: {
        result: `Around ${monthDay(ovulation)}`,
        text: [
          isLuteal
            ? "This is in your next cycle. Bloom counts back 14 days from the expected period at its end."
            : "Bloom counts back 14 days from your next expected period.",
          "Cycles vary, so ovulation can come earlier or later.",
          ...pointer,
        ],
      },
    },
    {
      name: "Fertile window",
      value: dateRange(...fertile, "short"),
      answer: {
        result: dateRange(...fertile),
        text: [
          `${isLuteal ? "This is in your next cycle. " : ""}The fertile window is the 5 days before ovulation and the day itself.`,
          "Cycles vary, so it can come earlier or later. Don’t use it to prevent pregnancy.",
          ...pointer,
        ],
      },
    },
  ];
}

function sceneOf({
  today,
  cycle = 29,
  explanation = fromRecorded,
  isAnswered = false,
  isContraceptionSet = true,
  ...last
}: Story) {
  const from = addDays(start, cycle);
  const to = addDays(from, periodDays - 1);
  const isLate = today > from;
  const days = isLate
    ? inclusiveSpan(from, today) - 1
    : inclusiveSpan(today, from) - 1;
  return {
    today,
    start,
    end: last.end,
    expected: { from, to },
    headline: isLate
      ? `Period ${daysText(days)} late`
      : days === 0
        ? "Period expected today"
        : `Period in ${daysText(days)}`,
    date: isLate
      ? `Expected ${monthDay(from)}`
      : days === 0
        ? undefined
        : `Around ${monthDay(from)}`,
    isLate,
    isVeryLate: isLate && days >= cycle,
    isAnswered,
    explanation,
    rows: isLate ? undefined : rowsOf(today, cycle, isContraceptionSet),
  };
}

const early = date("2026-12-12");
const near = date("2026-12-27");
const late = date("2027-01-03");

export const countdown = sceneOf({ today: near, end });
export const farAway = sceneOf({ today: early, end });
export const expectedToday = sceneOf({ today: date("2027-01-01"), end });
export const twoDaysLate = sceneOf({ today: late, end });
export const answered = sceneOf({ today: late, end, isAnswered: true });
export const veryLate = sceneOf({ today: date("2027-02-03"), end });
export const noLastDay = sceneOf({ today: near });
export const noLastDayLate = sceneOf({ today: late });
export const contraceptionNotSet = sceneOf({
  today: early,
  end,
  isContraceptionSet: false,
});
export const longCycle = sceneOf({ today: early, end, cycle: 42 });
export const setLength = sceneOf({
  today: early,
  end,
  explanation: [
    "Bloom counts the 29 days you set in Settings from the start of your last period.",
    cyclesVary,
  ],
});
export const varying = sceneOf({
  today: early,
  end,
  explanation: [
    "Your 5 cycles from the past 6 months averaged 29 days, so Bloom counts 29 days from the start of your last period.",
    "Your cycles vary a lot, so this may shift.",
  ],
});
export const starting = sceneOf({
  today: early,
  end,
  cycle: 28,
  explanation: [
    "Bloom has no recent full cycle to use, so it counts 28 days from the start of your last period.",
    "Once you record your next period, Bloom uses your own cycles.",
    cyclesVary,
  ],
});
