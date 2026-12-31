import { invalid, valid } from "./validation";
import type { Validated } from "./validation";

export const longestUsualPeriodLength = 14;

export function validateUsualPeriodLength(days: number): Validated<number> {
  return Number.isInteger(days) && days >= 1 && days <= longestUsualPeriodLength
    ? valid(days)
    : invalid([{ field: "days", code: "not-an-allowed-value" }]);
}
