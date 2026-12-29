import { invalid, recordFields, valid } from "./validation";
import type { InvalidReason, Validated } from "./validation";

export type PeriodId = string;

export type GapAnchor =
  | {
      readonly kind: "between";
      readonly earlier: PeriodId;
      readonly later: PeriodId;
    }
  | { readonly kind: "before-earliest"; readonly earliest: PeriodId }
  | { readonly kind: "after-latest"; readonly latest: PeriodId };

export interface IncompleteHistoryGap {
  readonly anchor: GapAnchor;
}

const anchorFields = {
  between: ["earlier", "later"],
  "before-earliest": ["earliest"],
  "after-latest": ["latest"],
} as const;

type AnchorKind = keyof typeof anchorFields;

function isAnchorKind(value: unknown): value is AnchorKind {
  return typeof value === "string" && Object.hasOwn(anchorFields, value);
}

function periodIds(
  fields: Readonly<Record<string, unknown>>,
  names: readonly string[],
): Validated<readonly PeriodId[]> {
  const reasons: InvalidReason[] = [];
  const ids: PeriodId[] = [];
  for (const name of names) {
    const value = fields[name];
    if (value === undefined) {
      reasons.push({ field: `anchor.${name}`, code: "required" });
    } else if (typeof value !== "string" || value === "") {
      reasons.push({ field: `anchor.${name}`, code: "not-a-period-id" });
    } else {
      ids.push(value);
    }
  }
  return reasons.length > 0 ? invalid(reasons) : valid(ids);
}

function validateGapAnchor(input: unknown): Validated<GapAnchor> {
  const kindInput: unknown =
    typeof input === "object" && input !== null
      ? (input as { kind?: unknown }).kind
      : undefined;
  if (!isAnchorKind(kindInput)) {
    const shaped = recordFields(input, ["kind"], "anchor");
    return shaped.kind === "invalid"
      ? shaped
      : invalid([{ field: "anchor.kind", code: "not-an-allowed-value" }]);
  }
  const names = anchorFields[kindInput];
  const fields = recordFields(input, ["kind", ...names], "anchor");
  if (fields.kind === "invalid") {
    return fields;
  }
  const ids = periodIds(fields.value, names);
  if (ids.kind === "invalid") {
    return ids;
  }
  const [first = "", second = ""] = ids.value;
  switch (kindInput) {
    case "between":
      return first === second
        ? invalid([{ field: "anchor.later", code: "same-period" }])
        : valid({ kind: "between", earlier: first, later: second });
    case "before-earliest":
      return valid({ kind: "before-earliest", earliest: first });
    case "after-latest":
      return valid({ kind: "after-latest", latest: first });
  }
}

export function validateIncompleteHistoryGap(
  input: unknown,
): Validated<IncompleteHistoryGap> {
  const fields = recordFields(input, ["anchor"]);
  if (fields.kind === "invalid") {
    return fields;
  }
  if (fields.value.anchor === undefined) {
    return invalid([{ field: "anchor", code: "required" }]);
  }
  const anchor = validateGapAnchor(fields.value.anchor);
  return anchor.kind === "invalid" ? anchor : valid({ anchor: anchor.value });
}

export function gapId(anchor: GapAnchor): string {
  switch (anchor.kind) {
    case "between":
      return `between:${anchor.earlier}:${anchor.later}`;
    case "before-earliest":
      return `before-earliest:${anchor.earliest}`;
    case "after-latest":
      return `after-latest:${anchor.latest}`;
  }
}

export function historyIntervals(
  periods: readonly PeriodId[],
): readonly GapAnchor[] {
  const [earliest, ...rest] = periods;
  if (earliest === undefined) {
    return [];
  }
  const intervals: GapAnchor[] = [{ kind: "before-earliest", earliest }];
  let earlier = earliest;
  for (const later of rest) {
    intervals.push({ kind: "between", earlier, later });
    earlier = later;
  }
  return [...intervals, { kind: "after-latest", latest: earlier }];
}

interface PeriodChange {
  readonly changed: PeriodId;
  readonly before: readonly PeriodId[];
  readonly after: readonly PeriodId[];
}

interface ReanchoredGaps {
  readonly anchors: readonly GapAnchor[];
  readonly split?: {
    readonly gapId: string;
    readonly earlier: GapAnchor;
    readonly later: GapAnchor;
  };
}

export function reanchorGaps(
  gaps: readonly IncompleteHistoryGap[],
  { changed, before, after }: PeriodChange,
): ReanchoredGaps {
  const left = before.indexOf(changed);
  const entered = after.indexOf(changed);
  if (left === entered) {
    return { anchors: gaps.map(({ anchor }) => anchor) };
  }
  const marked = new Set(gaps.map(({ anchor }) => gapId(anchor)));
  const joined = new Map<number, string>();
  for (const [index, anchor] of historyIntervals(before).entries()) {
    const id = gapId(anchor);
    if (marked.has(id)) {
      joined.set(left >= 0 && index > left ? index - 1 : index, id);
    }
  }
  const intervals = historyIntervals(after);
  const splitId = joined.get(entered);
  joined.delete(entered);
  const anchors = intervals.filter(
    (_, index) =>
      index !== entered &&
      joined.has(entered >= 0 && index > entered ? index - 1 : index),
  );
  const [earlier, later] = intervals.slice(entered);
  return splitId === undefined || earlier === undefined || later === undefined
    ? { anchors }
    : { anchors, split: { gapId: splitId, earlier, later } };
}
