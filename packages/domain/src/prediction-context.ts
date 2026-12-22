import { parseCalendarDate } from "./calendar-date";
import type { CalendarDate } from "./calendar-date";
import { invalid, recordFields, valid } from "./validation";
import type { Validated } from "./validation";

type ContraceptionStatus = "using" | "not-using";

export interface OngoingContraceptionContext {
  readonly status?: ContraceptionStatus;
  readonly lastChangedAwayFromUsing?: CalendarDate;
}

export const contraceptionContextNotSet: OngoingContraceptionContext =
  Object.freeze({});

export function validateContraceptionStatus(
  input: unknown,
): Validated<ContraceptionStatus | undefined> {
  return input === undefined || input === "using" || input === "not-using"
    ? valid(input)
    : invalid([{ field: "status", code: "not-an-allowed-value" }]);
}

function contextOf(
  status: ContraceptionStatus | undefined,
  lastChangedAwayFromUsing: CalendarDate | undefined,
): OngoingContraceptionContext {
  return {
    ...(status === undefined ? {} : { status }),
    ...(lastChangedAwayFromUsing === undefined
      ? {}
      : { lastChangedAwayFromUsing }),
  };
}

export function validateOngoingContraceptionContext(
  input: unknown,
): Validated<OngoingContraceptionContext> {
  const fields = recordFields(input, ["status", "lastChangedAwayFromUsing"]);
  if (fields.kind === "invalid") {
    return fields;
  }
  const status = validateContraceptionStatus(fields.value.status);
  const dateInput = fields.value.lastChangedAwayFromUsing;
  const date = parseCalendarDate(dateInput);
  const reasons = [
    ...(status.kind === "invalid" ? status.reasons : []),
    ...(dateInput !== undefined && date === undefined
      ? [
          {
            field: "lastChangedAwayFromUsing",
            code: "not-a-calendar-date",
          } as const,
        ]
      : []),
  ];
  if (status.kind === "invalid" || reasons.length > 0) {
    return invalid(reasons);
  }
  return valid(contextOf(status.value, date));
}

export function changeContraceptionContext(
  context: OngoingContraceptionContext,
  status: ContraceptionStatus | undefined,
  localDate: CalendarDate,
): OngoingContraceptionContext {
  const leavesUsing = context.status === "using" && status !== "using";
  return contextOf(
    status,
    leavesUsing ? localDate : context.lastChangedAwayFromUsing,
  );
}

export function validateManualPredictionPause(
  input: unknown,
): Validated<boolean> {
  return typeof input === "boolean"
    ? valid(input)
    : invalid([{ field: "paused", code: "not-an-allowed-value" }]);
}
