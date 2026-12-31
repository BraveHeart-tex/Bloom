import {
  longestSetCycleLength,
  longestUsualPeriodLength,
  shortestSetCycleLength,
} from "@bloom/domain";

export interface LengthChoice {
  readonly name: string;
  readonly explanation: string;
  readonly min: number;
  readonly max: number;
  readonly startsOn: number;
}

export const usualPeriodLengthChoice: LengthChoice = {
  name: "Usual period length",
  explanation: "From the first day to the last, both included.",
  min: 1,
  max: longestUsualPeriodLength,
  startsOn: 4,
};

export const cycleLengthChoice: LengthChoice = {
  name: "Cycle length",
  explanation: "From the start of one period to the next.",
  min: shortestSetCycleLength,
  max: longestSetCycleLength,
  startsOn: 28,
};
