import {
  addDays,
  compareCalendarDates,
  gapId,
  historyIntervals,
  reanchorGaps,
  validateIncompleteHistoryGap,
} from "@bloom/domain";
import type { GapAnchor, Invalid } from "@bloom/domain";
import type { AccountDatabase, StoredGap, StoredPeriod } from "./databases";
import { runForecastInputCommand } from "./forecast";
import type { CommandResult, GapSide, ResolutionRequired } from "./results";
import type { CommandContext } from "./runner";

interface MarkHistoryGap {
  readonly anchor: GapAnchor;
}

interface RemoveHistoryGap {
  readonly id: string;
}

export interface GapCommands {
  readonly markHistoryGap: (
    input: MarkHistoryGap,
  ) => Promise<CommandResult<StoredGap>>;
  readonly removeHistoryGap: (
    input: RemoveHistoryGap,
  ) => Promise<CommandResult<RemoveHistoryGap>>;
}

type SideAnswer = "still-incomplete" | "complete";

export interface GapAnswers {
  readonly gapId: string;
  readonly earlier?: SideAnswer | undefined;
  readonly later?: SideAnswer | undefined;
}

const refusedAnchor = (
  code: "not-consecutive-periods" | "already-marked",
): Invalid => ({ kind: "invalid", reasons: [{ field: "anchor", code }] });

export function gapCommands(context: CommandContext): GapCommands {
  const { db } = context;
  return {
    markHistoryGap(input) {
      const entered = validateIncompleteHistoryGap(input);
      if (entered.kind === "invalid") {
        return Promise.resolve(entered);
      }
      const gap: StoredGap = {
        id: gapId(entered.value.anchor),
        ...entered.value,
      };
      return runForecastInputCommand(context, async () => {
        const periods = await db.periods.orderBy("start").primaryKeys();
        if (!historyIntervals(periods).some((at) => gapId(at) === gap.id)) {
          return refusedAnchor("not-consecutive-periods");
        }
        if ((await db.historyGaps.get(gap.id)) !== undefined) {
          return refusedAnchor("already-marked");
        }
        await db.historyGaps.add(gap);
        return { kind: "write", value: gap };
      });
    },
    removeHistoryGap({ id }) {
      return runForecastInputCommand(context, async () => {
        if ((await db.historyGaps.get(id)) === undefined) {
          return { kind: "conflict", reason: "stale-revision" };
        }
        await db.historyGaps.delete(id);
        return { kind: "write", value: { id } };
      });
    },
  };
}

const sideNames = ["earlier", "later"] as const;

function hasDays({ afterDay, beforeDay }: GapSide): boolean {
  return (
    afterDay === undefined ||
    beforeDay === undefined ||
    compareCalendarDates(addDays(afterDay, 1), beforeDay) < 0
  );
}

function splitSides(
  periods: readonly StoredPeriod[],
  changed: string,
): ResolutionRequired["sides"] {
  const index = periods.findIndex(({ id }) => id === changed);
  const [earlier, period, later] = [
    index > 0 ? periods[index - 1] : undefined,
    periods[index],
    periods[index + 1],
  ];
  const earlierSide: GapSide = {
    ...(earlier && { afterDay: earlier.end ?? earlier.start }),
    ...(period && { beforeDay: period.start }),
  };
  const laterSide: GapSide = {
    ...(period && { afterDay: period.end ?? period.start }),
    ...(later && { beforeDay: later.start }),
  };
  return {
    ...(hasDays(earlierSide) && { earlier: earlierSide }),
    ...(hasDays(laterSide) && { later: laterSide }),
  };
}

export async function saveReanchoredGaps(
  db: AccountDatabase,
  changed: string,
  before: readonly StoredPeriod[],
  answers?: GapAnswers,
): Promise<ResolutionRequired | undefined> {
  const gaps = await db.historyGaps.toArray();
  if (gaps.length === 0) {
    return undefined;
  }
  const after = await db.periods.orderBy("start").toArray();
  const { anchors, split } = reanchorGaps(gaps, {
    changed,
    before: before.map(({ id }) => id),
    after: after.map(({ id }) => id),
  });
  const answered: GapAnchor[] = [];
  if (split !== undefined) {
    const sides = splitSides(after, changed);
    const asked = sideNames.filter((side) => sides[side] !== undefined);
    const given = answers?.gapId === split.gapId ? answers : undefined;
    if (asked.some((side) => given?.[side] === undefined)) {
      return { kind: "resolution-required", gapId: split.gapId, sides };
    }
    answered.push(
      ...asked
        .filter((side) => given?.[side] === "still-incomplete")
        .map((side) => split[side]),
    );
  }
  await db.historyGaps.clear();
  await db.historyGaps.bulkAdd(
    [...anchors, ...answered].map((anchor) => ({ id: gapId(anchor), anchor })),
  );
  return undefined;
}
