import { parseCalendarDate } from "./calendar-date";
import type { CalendarDate } from "./calendar-date";

type InvalidCode =
  | "not-a-record"
  | "unknown-field"
  | "required"
  | "not-a-calendar-date"
  | "end-before-start"
  | "after-today"
  | "too-far-ahead"
  | "not-an-allowed-value"
  | "not-a-period-id"
  | "same-period"
  | "not-consecutive-periods"
  | "already-marked"
  | "empty-set"
  | "duplicate-value"
  | "mixed-exclusive-set";

export interface InvalidReason {
  readonly field?: string;
  readonly code: InvalidCode;
}

export interface Invalid {
  readonly kind: "invalid";
  readonly reasons: readonly InvalidReason[];
}

export interface Valid<T> {
  readonly kind: "valid";
  readonly value: T;
}

export type Validated<T> = Valid<T> | Invalid;

export function valid<T>(value: T): Valid<T> {
  return { kind: "valid", value };
}

export function invalid(reasons: readonly InvalidReason[]): Invalid {
  return { kind: "invalid", reasons };
}

export function recordFields(
  input: unknown,
  allowed: readonly string[],
  field?: string,
): Validated<Readonly<Record<string, unknown>>> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return invalid([
      field === undefined
        ? { code: "not-a-record" }
        : { field, code: "not-a-record" },
    ]);
  }
  const unknown = Object.keys(input).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    return invalid(
      unknown.map((key) => ({
        field: field === undefined ? key : `${field}.${key}`,
        code: "unknown-field",
      })),
    );
  }
  return valid(input as Readonly<Record<string, unknown>>);
}

export function oneOf<T extends string>(
  input: unknown,
  field: string,
  allowed: readonly T[],
): Validated<T | undefined> {
  return input === undefined ||
    (typeof input === "string" &&
      (allowed as readonly string[]).includes(input))
    ? valid(input as T | undefined)
    : invalid([{ field, code: "not-an-allowed-value" }]);
}

export function selectionOf<T extends string>(
  input: unknown,
  field: string,
  allowed: readonly T[],
  exclusive: readonly T[] = [],
): Validated<readonly T[] | undefined> {
  if (input === undefined) {
    return valid(undefined);
  }
  if (!Array.isArray(input)) {
    return invalid([{ field, code: "not-an-allowed-value" }]);
  }
  const members: readonly unknown[] = input;
  if (members.length === 0) {
    return invalid([{ field, code: "empty-set" }]);
  }
  const vocabulary: readonly unknown[] = allowed;
  if (!members.every((member) => vocabulary.includes(member))) {
    return invalid([{ field, code: "not-an-allowed-value" }]);
  }
  if (new Set(members).size !== members.length) {
    return invalid([{ field, code: "duplicate-value" }]);
  }
  if (
    members.length > 1 &&
    members.some((member) => (exclusive as readonly unknown[]).includes(member))
  ) {
    return invalid([{ field, code: "mixed-exclusive-set" }]);
  }
  return valid(allowed.filter((value) => members.includes(value)));
}

export function reasonsOf(
  ...results: readonly Validated<unknown>[]
): readonly InvalidReason[] {
  return results.flatMap((result) =>
    result.kind === "invalid" ? result.reasons : [],
  );
}

type WithoutAbsent<T> = {
  readonly [K in keyof T as undefined extends T[K] ? never : K]: T[K];
} & {
  readonly [K in keyof T as undefined extends T[K] ? K : never]?: Exclude<
    T[K],
    undefined
  >;
};

export function withoutAbsent<T extends object>(record: T): WithoutAbsent<T> {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined),
  ) as WithoutAbsent<T>;
}

export function requiredDate(
  input: unknown,
  field: string,
): Validated<CalendarDate> {
  if (input === undefined) {
    return invalid([{ field, code: "required" }]);
  }
  const date = parseCalendarDate(input);
  return date === undefined
    ? invalid([{ field, code: "not-a-calendar-date" }])
    : valid(date);
}
