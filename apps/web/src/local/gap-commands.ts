import {
  gapId,
  historyIntervals,
  reanchorGaps,
  validateIncompleteHistoryGap,
} from "@bloom/domain";
import type { GapAnchor, Invalid } from "@bloom/domain";
import type { AccountDatabase, StoredGap, StoredPeriod } from "./databases";
import type { CommandResult, ResolutionRequired } from "./results";
import { runCommand } from "./runner";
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
  readonly earlier: SideAnswer;
  readonly later: SideAnswer;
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
      return runCommand(context, async () => {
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
      return runCommand(context, async () => {
        if ((await db.historyGaps.get(id)) === undefined) {
          return { kind: "conflict", reason: "stale-revision" };
        }
        await db.historyGaps.delete(id);
        return { kind: "write", value: { id } };
      });
    },
  };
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
  return {
    earlier: {
      ...(earlier && { afterDay: earlier.end ?? earlier.start }),
      ...(period && { beforeDay: period.start }),
    },
    later: {
      ...(period && { afterDay: period.end ?? period.start }),
      ...(later && { beforeDay: later.start }),
    },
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
  if (split !== undefined && split.gapId !== answers?.gapId) {
    return {
      kind: "resolution-required",
      gapId: split.gapId,
      sides: splitSides(after, changed),
    };
  }
  const answered = (["earlier", "later"] as const).flatMap((side) =>
    split !== undefined && answers?.[side] === "still-incomplete"
      ? [split[side]]
      : [],
  );
  await db.historyGaps.clear();
  await db.historyGaps.bulkAdd(
    [...anchors, ...answered].map((anchor) => ({ id: gapId(anchor), anchor })),
  );
  return undefined;
}
