import { invalid, valid } from "./validation";
import type { Validated } from "./validation";

export const shortestSetCycleLength = 15;
export const longestSetCycleLength = 90;

export function validateSetCycleLength(days: number): Validated<number> {
  return Number.isInteger(days) &&
    days >= shortestSetCycleLength &&
    days <= longestSetCycleLength
    ? valid(days)
    : invalid([{ field: "days", code: "not-an-allowed-value" }]);
}
