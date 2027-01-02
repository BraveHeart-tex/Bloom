import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, DailyObservation, Period } from "@bloom/domain";
import { dateRange, monthDay } from "../../src/app/dates.ts";
import { symptomTiles } from "../../src/app/day-logging.tsx";
import { moods } from "../../src/app/day-rows.tsx";
import { accountWith, date } from "../fixtures.ts";

export interface Scene {
  readonly today: CalendarDate;
  readonly selected?: CalendarDate;
  readonly details?: Omit<DailyObservation, "date">;
  readonly period?: Period;
  readonly otherPeriods?: readonly Period[];
  readonly estimate?: Period;
  readonly gap?: Period;
  readonly headsUp?: readonly CalendarDate[];
  readonly spotting?: readonly CalendarDate[];
  readonly logs?: readonly CalendarDate[];
  readonly intimacy?: readonly CalendarDate[];
}

const december = (...days: readonly number[]) =>
  days.map((day) => date(`2026-12-${String(day).padStart(2, "0")}`));

const span = (start: string, end: string): Period => ({
  start: date(start),
  end: date(end),
});

const ended = span("2026-12-21", "2026-12-25");
const cycleBefore = span("2026-11-26", "2026-11-30");

export const recordedMonth: Scene = {
  today: date("2026-12-22"),
  period: span("2026-12-08", "2026-12-12"),
  spotting: december(4, 17),
  logs: december(4, 9, 10, 15, 20),
};

export const onlyToday: Scene = { today: date("2026-12-22") };

export const emptyDay: Scene = {
  ...recordedMonth,
  selected: date("2026-12-14"),
};

export const busyMonth: Scene = {
  today: date("2026-12-29"),
  period: span("2026-12-28", "2027-01-01"),
  otherPeriods: [span("2026-12-10", "2026-12-14")],
  gap: span("2026-12-01", "2026-12-09"),
  spotting: december(3, 18, 24),
  logs: december(3, 11, 12, 18, 21, 24, 28, 29),
  intimacy: december(6, 18, 22),
};

export const fullDay: Scene = {
  ...busyMonth,
  selected: date("2026-12-18"),
  details: {
    flow: "no-flow",
    symptoms: { "cramps-pain": "moderate", headache: "unspecified" },
    mood: ["calm", "sad"],
    energy: "low",
    discharge: ["creamy"],
  },
};

export const firstDay: Scene = {
  today: date("2026-12-23"),
  period: span("2026-12-23", "2026-12-27"),
  logs: december(16, 23),
  headsUp: december(28, 29),
};

export const periodDay: Scene = {
  ...recordedMonth,
  selected: date("2026-12-10"),
};

export const dayAhead: Scene = {
  ...firstDay,
  selected: date("2026-12-27"),
};

export const lastDay: Scene = {
  today: date("2026-12-25"),
  period: ended,
  logs: december(21, 22, 25),
  headsUp: december(26, 27),
};

export const headsUpAfter: Scene = {
  ...lastDay,
  selected: date("2026-12-26"),
};

export const headsUpToday: Scene = {
  today: date("2026-12-26"),
  period: ended,
  headsUp: december(26, 27),
};

export const headsUpOver: Scene = {
  today: date("2026-12-28"),
  period: ended,
  logs: december(21, 22, 25),
};

export const spottingLogged: Scene = {
  today: date("2026-12-26"),
  period: ended,
  logs: december(21, 22),
  spotting: december(26),
  headsUp: december(26, 27),
};

export const expectedDay: Scene = {
  today: date("2026-12-18"),
  period: cycleBefore,
  estimate: span("2026-12-24", "2026-12-24"),
  logs: december(9, 14),
  headsUp: december(23, 24),
};

export const expectedRange: Scene = {
  ...expectedDay,
  estimate: span("2026-12-24", "2026-12-28"),
  selected: date("2026-12-23"),
};

const isWithin = (day: CalendarDate, span: Period | undefined) =>
  span !== undefined && span.start <= day && day <= (span.end ?? span.start);

export type Mark = ReturnType<typeof marksOf>;

export function marksOf(scene: Scene) {
  const { days, blanks } = calendarMonth(scene.today);
  const periods = [scene.period, ...(scene.otherPeriods ?? [])];
  const recorded = days.map((day) => periods.some((p) => isWithin(day, p)));
  const spotting = days.map((day) => scene.spotting?.includes(day) === true);
  return {
    days,
    blanks,
    passed: days.map((day, i) => recorded[i] === true && day <= scene.today),
    ahead: days.map((day, i) => recorded[i] === true && day > scene.today),
    estimate: days.map((day) => isWithin(day, scene.estimate)),
    incomplete: days.map((day) => isWithin(day, scene.gap)),
    spotting,
    headsUp: withoutLogged(scene.headsUp, days, spotting),
    logs: days.map((day) => scene.logs?.includes(day) === true),
    intimacy: days.map((day) => scene.intimacy?.includes(day) === true),
    today: days.map((day) => day === scene.today),
  };
}

const withoutLogged = (
  headsUp: readonly CalendarDate[] = [],
  days: readonly CalendarDate[],
  spotting: readonly boolean[],
) => days.map((day, index) => headsUp.includes(day) && !spotting[index]);

const observationOn = (
  scene: Scene,
  day: CalendarDate,
): DailyObservation | undefined => {
  const isLogged = scene.logs?.includes(day) === true;
  const hasSpotting = scene.spotting?.includes(day) === true;
  if (!isLogged && !hasSpotting) return undefined;
  const isRecorded = [scene.period, ...(scene.otherPeriods ?? [])].some(
    (period) => isWithin(day, period),
  );
  const usual: Omit<DailyObservation, "date"> = isRecorded
    ? { flow: "medium", symptoms: { "cramps-pain": "mild" } }
    : { mood: ["calm"] };
  return {
    date: day,
    ...(isLogged &&
      (day === scene.selected && scene.details ? scene.details : usual)),
    ...(hasSpotting && { spotting: "spotting-noticed" }),
  };
};

export function accountOf(
  scene: Scene,
  forecast?: Pick<
    Parameters<typeof accountWith>[0],
    "estimates" | "expectedPeriod"
  >,
) {
  const { days } = calendarMonth(scene.today);
  return accountWith({
    ...forecast,
    today: scene.today,
    periods: periodsOf(scene),
    gaps: scene.gap
      ? [{ kind: "before-earliest", earliest: "synthetic-period-1" }]
      : [],
    observations: days.flatMap((day) => observationOn(scene, day) ?? []),
    logged: days
      .map((date) => ({
        date,
        hasSpotting: scene.spotting?.includes(date) === true,
        hasOther: scene.logs?.includes(date) === true,
      }))
      .filter(({ hasSpotting, hasOther }) => hasSpotting || hasOther),
    isSexualActivityOn: scene.intimacy !== undefined,
    encounterDates: scene.intimacy ?? [],
    encounters: (scene.intimacy ?? []).map((day) => ({ date: day })),
  });
}

export const periodsOf = ({ period, otherPeriods = [] }: Scene) =>
  [...otherPeriods, ...(period ? [period] : [])].map((recorded, index) => ({
    ...recorded,
    id: `synthetic-period-${String(index + 1)}`,
    revision: 1,
  }));

export function headsUpReason(scene: Scene, day: CalendarDate) {
  const { headsUp = [], spotting = [], estimate, period } = scene;
  if (!headsUp.includes(day) || spotting.includes(day)) return undefined;
  if (estimate) return `Your period may start ${possibleStart(estimate)}.`;
  return period?.end && `Your period ended ${monthDay(period.end, "short")}.`;
}

const possibleStart = ({ start, end = start }: Period) =>
  start === end ? monthDay(start, "short") : dateRange(start, end, "short");

const flowNames = {
  "no-flow": "None",
  light: "Light",
  medium: "Medium",
  heavy: "Heavy",
};
const energyNames = { low: "Low", usual: "Usual", high: "High" };

const labelsOf = <Value extends string>(
  choices: readonly { readonly value: Value; readonly label: string }[],
  isChosen: (value: Value) => boolean,
) =>
  choices
    .filter(({ value }) => isChosen(value))
    .map(({ label }) => label)
    .join(", ");

export function summaryOf(scene: Scene, day: CalendarDate) {
  const period = periodsOf(scene).find((recorded) => isWithin(day, recorded));
  const seen = observationOn(scene, day);
  const { flow, spotting, symptoms = {}, mood = [], energy } = seen ?? {};
  return [
    {
      name: "Period",
      value: period?.end && dateRange(period.start, period.end, "short"),
    },
    {
      name: "History",
      value: isWithin(day, scene.gap) ? "Incomplete" : undefined,
    },
    { name: "Flow", value: flow && flowNames[flow] },
    { name: "Spotting", value: spotting && "Noticed" },
    {
      name: "Symptoms",
      value: labelsOf(symptomTiles, (symptom) => symptom in symptoms),
    },
    { name: "Mood", value: labelsOf(moods, (one) => mood.includes(one)) },
    { name: "Energy", value: energy && energyNames[energy] },
    { name: "Discharge", value: seen?.discharge && "Creamy" },
    {
      name: "Intimacy",
      value: scene.intimacy?.includes(day) ? "Recorded" : undefined,
    },
  ].filter(({ value }) => value);
}
