import {
  compareCalendarDates,
  today,
  validateDailyObservation,
} from "@bloom/domain";
import type { DailyObservation, DeviceClock } from "@bloom/domain";
import type { StoredObservation } from "./databases";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext, Outcome } from "./runner";

type ObservationField = Exclude<keyof DailyObservation, "date">;

interface ObservationEdit {
  readonly date: string;
  readonly expectedRevision?: number | undefined;
}

type SetObservationField = {
  [Field in ObservationField]: ObservationEdit & {
    readonly field: Field;
    readonly value: NonNullable<DailyObservation[Field]>;
  };
}[ObservationField];

interface ClearObservationField extends ObservationEdit {
  readonly field: ObservationField;
}

interface ObservationUndo {
  readonly changeRevision: number;
  readonly before: DailyObservation;
}

interface ObservationChange {
  readonly observation: StoredObservation | undefined;
  readonly undo: ObservationUndo;
}

export interface ObservationCommands {
  readonly setObservationField: (
    input: SetObservationField,
  ) => Promise<CommandResult<ObservationChange>>;
  readonly clearObservationField: (
    input: ClearObservationField,
  ) => Promise<CommandResult<ObservationChange>>;
  readonly undoObservationChange: (
    input: ObservationUndo,
  ) => Promise<CommandResult<StoredObservation | undefined>>;
}

const staleRevision = { kind: "conflict", reason: "stale-revision" } as const;

export function observationCommands(
  context: CommandContext,
  clock: DeviceClock,
): ObservationCommands {
  const { db } = context;

  async function save(
    input: unknown,
    revision: number,
    refuseFirstAfterToday: boolean,
  ): Promise<Outcome<StoredObservation | undefined>> {
    const result = validateDailyObservation(input);
    if (result.kind === "invalid") {
      return result;
    }
    if (result.value.kind === "delete") {
      await db.dailyObservations.delete(result.value.date);
      return { kind: "write", value: undefined };
    }
    const { observation } = result.value;
    if (
      refuseFirstAfterToday &&
      compareCalendarDates(observation.date, today(clock)) > 0
    ) {
      return {
        kind: "invalid",
        reasons: [{ field: "date", code: "after-today" }],
      };
    }
    const stored: StoredObservation = { ...observation, revision };
    await db.dailyObservations.put(stored);
    return { kind: "write", value: stored };
  }

  function change(
    { date, expectedRevision }: ObservationEdit,
    field: ObservationField,
    value?: unknown,
  ): Promise<CommandResult<ObservationChange>> {
    const entered = validateDailyObservation({ [field]: value, date });
    if (entered.kind === "invalid") {
      return Promise.resolve(entered);
    }
    const day =
      entered.value.kind === "store"
        ? entered.value.observation.date
        : entered.value.date;
    return runCommand(context, async (dataRevision) => {
      const { revision, ...before } = (await db.dailyObservations.get(day)) ?? {
        revision: undefined,
        date: day,
      };
      if (revision !== expectedRevision) {
        return staleRevision;
      }
      const saved = await save(
        { ...before, [field]: value },
        dataRevision,
        revision === undefined,
      );
      return saved.kind === "write"
        ? {
            kind: "write",
            value: {
              observation: saved.value,
              undo: { changeRevision: dataRevision, before },
            },
          }
        : saved;
    });
  }

  return {
    setObservationField(input) {
      return change(input, input.field, input.value);
    },
    clearObservationField(input) {
      return change(input, input.field);
    },
    undoObservationChange({ changeRevision, before }) {
      return runCommand(context, async (dataRevision) =>
        dataRevision === changeRevision + 1
          ? save(before, dataRevision, false)
          : staleRevision,
      );
    },
  };
}
