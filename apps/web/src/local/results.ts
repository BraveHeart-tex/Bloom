import type { CalendarDate, Invalid } from "@bloom/domain";
import type { StoredPeriod } from "./databases";

type StorageFailureCode =
  "quota-exceeded" | "unavailable" | "interrupted" | "unexpected";

interface Committed<T> {
  readonly kind: "committed";
  readonly dataRevision: number;
  readonly value: T;
}

export type Conflict =
  | { readonly kind: "conflict"; readonly reason: "stale-revision" }
  | { readonly kind: "conflict"; readonly reason: "section-disabled" }
  | {
      readonly kind: "conflict";
      readonly reason: "overlap";
      readonly periods: readonly StoredPeriod[];
    };

export const staleRevision = {
  kind: "conflict",
  reason: "stale-revision",
} as const;

export interface GapSide {
  readonly afterDay?: CalendarDate;
  readonly beforeDay?: CalendarDate;
}

export interface ResolutionRequired {
  readonly kind: "resolution-required";
  readonly gapId: string;
  readonly sides: { readonly earlier?: GapSide; readonly later?: GapSide };
}

export interface Fenced {
  readonly kind: "fenced";
}

export interface Revoked {
  readonly kind: "revoked";
}

export interface MigrationFailed {
  readonly kind: "migration-failed";
}

export interface ReloadRequired {
  readonly kind: "reload-required";
}

export interface StorageFailed {
  readonly kind: "storage-failed";
  readonly code: StorageFailureCode;
}

export type Refusal =
  Invalid | Conflict | ResolutionRequired | Fenced | StorageFailed;

export type CommandResult<T> = Committed<T> | Refusal;

export type QueryResult<T> =
  { readonly kind: "read"; readonly value: T } | Fenced | StorageFailed;

const unavailableNames = new Set([
  "DatabaseClosedError",
  "InvalidStateError",
  "MissingAPIError",
  "NoSuchDatabaseError",
  "OpenFailedError",
  "UnknownError",
  "VersionError",
]);

const interruptedNames = new Set([
  "AbortError",
  "PrematureCommitError",
  "TransactionInactiveError",
]);

function errorNames(error: unknown): string[] {
  const names: string[] = [];
  let current: unknown = error;
  while (typeof current === "object" && current !== null && names.length < 4) {
    const { name, inner } = current as { name?: unknown; inner?: unknown };
    if (typeof name === "string") {
      names.push(name);
    }
    current = inner;
  }
  return names;
}

export function storageFailed(error: unknown): StorageFailed {
  const names = errorNames(error);
  if (names.includes("QuotaExceededError")) {
    return { kind: "storage-failed", code: "quota-exceeded" };
  }
  if (names.some((name) => unavailableNames.has(name))) {
    return { kind: "storage-failed", code: "unavailable" };
  }
  if (names.some((name) => interruptedNames.has(name))) {
    return { kind: "storage-failed", code: "interrupted" };
  }
  return { kind: "storage-failed", code: "unexpected" };
}
