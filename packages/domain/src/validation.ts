type InvalidCode =
  | "not-a-record"
  | "unknown-field"
  | "required"
  | "not-a-calendar-date"
  | "end-before-start"
  | "not-an-allowed-value"
  | "not-a-period-id"
  | "same-period";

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
