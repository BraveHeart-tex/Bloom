import { addDays, type CalendarDate, inclusiveSpan } from "@bloom/domain";
import { dateRange, monthDay } from "../../src/app/dates.ts";
import { accountWith, date } from "../fixtures.ts";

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

type Basis = NonNullable<
  Parameters<typeof accountWith>[0]["expectedPeriod"]
>["basis"];

interface Story {
  readonly today: CalendarDate;
  readonly end?: CalendarDate;
  readonly cycle?: number;
  readonly basis?: Basis;
  readonly isContraceptionSet?: boolean;
}

export type Scene = ReturnType<typeof sceneOf>;

const start = date("2026-12-03");
const end = date("2026-12-07");
const periodDays = 5;

const recorded = (cycleLength: number, shortest: number, longest: number) =>
  ({
    kind: "recorded-cycles",
    cycleLength,
    count: 5,
    mean: cycleLength,
    shortest,
    longest,
  }) as const;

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
  basis = recorded(cycle, cycle - 2, cycle + 4),
  isContraceptionSet = true,
  ...last
}: Story) {
  const from = addDays(start, cycle);
  const to = addDays(from, periodDays - 1);
  const isLate = today > from;
  const days = isLate ? inclusiveSpan(from, today) - 1 : 0;
  return {
    today,
    start,
    end: last.end,
    expectedPeriod: { start: from, end: to, basis },
    isLate,
    isVeryLate: isLate && days >= cycle,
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
  basis: { kind: "set-cycle-length", cycleLength: 29 },
});
export const varying = sceneOf({
  today: early,
  end,
  basis: recorded(29, 24, 35),
});
export const starting = sceneOf({
  today: early,
  end,
  cycle: 28,
  basis: { kind: "starting-cycle", cycleLength: 28 },
});

export const lateAccount = (notYetOn?: CalendarDate) =>
  accountWith({
    today: late,
    periods: [{ start, end }],
    expectedPeriod: twoDaysLate.expectedPeriod,
    ...(notYetOn && { notYetOn }),
  });

export const farAwayAccount = accountWith({
  today: early,
  periods: [{ start, end }],
  expectedPeriod: farAway.expectedPeriod,
  estimates: {
    lutealStart: date("2026-12-19"),
    ovulation: date("2026-12-18"),
    fertileFrom: date("2026-12-13"),
  },
});
