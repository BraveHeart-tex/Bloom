import {
  compareCalendarDates,
  today,
  validateSexualEncounter,
} from "@bloom/domain";
import type { DeviceClock, SexualEncounter } from "@bloom/domain";
import type { AccountDatabase, StoredEncounter } from "./databases";
import { staleRevision } from "./results";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext, Outcome } from "./runner";

type EncounterDetails = Omit<SexualEncounter, "date">;

interface AddEncounter extends EncounterDetails {
  readonly date: string;
}

interface EncounterChange {
  readonly id: string;
  readonly expectedRevision: number;
}

interface EditEncounter extends EncounterChange {
  readonly details: EncounterDetails;
}

interface SexualActivityVisibility {
  readonly enabled: boolean;
}

export interface EncounterCommands {
  readonly setSexualActivityVisibility: (
    input: SexualActivityVisibility,
  ) => Promise<CommandResult<SexualActivityVisibility>>;
  readonly addEncounter: (
    input: AddEncounter,
  ) => Promise<CommandResult<StoredEncounter>>;
  readonly editEncounter: (
    input: EditEncounter,
  ) => Promise<CommandResult<StoredEncounter>>;
  readonly deleteEncounter: (
    input: EncounterChange,
  ) => Promise<CommandResult<{ readonly id: string }>>;
}

export async function isSexualActivityEnabled(
  db: AccountDatabase,
): Promise<boolean> {
  const setting = await db.settings.get("sexual-activity");
  return setting?.key === "sexual-activity" && setting.enabled;
}

export function encounterCommands(
  context: CommandContext,
  clock: DeviceClock,
  newId: () => string,
): EncounterCommands {
  const { db } = context;

  function runWhenEnabled<T>(
    write: (dataRevision: number) => Promise<Outcome<T>>,
  ): Promise<CommandResult<T>> {
    return runCommand(context, async (dataRevision) =>
      (await isSexualActivityEnabled(db))
        ? write(dataRevision)
        : { kind: "conflict", reason: "section-disabled" },
    );
  }

  function change<T>(
    { id, expectedRevision }: EncounterChange,
    write: (encounter: StoredEncounter) => Promise<Outcome<T>>,
  ): Promise<CommandResult<T>> {
    return runWhenEnabled(async () => {
      const encounter = await db.encounters.get(id);
      return encounter?.revision === expectedRevision
        ? write(encounter)
        : staleRevision;
    });
  }

  return {
    setSexualActivityVisibility({ enabled }) {
      return runCommand(context, async () => {
        await db.settings.put({ key: "sexual-activity", enabled });
        return { kind: "write", value: { enabled } };
      });
    },
    addEncounter(input) {
      const entered = validateSexualEncounter(input);
      if (entered.kind === "invalid") {
        return Promise.resolve(entered);
      }
      if (compareCalendarDates(entered.value.date, today(clock)) > 0) {
        return Promise.resolve({
          kind: "invalid",
          reasons: [{ field: "date", code: "after-today" }],
        });
      }
      return runWhenEnabled(async (dataRevision) => {
        const encounter = {
          id: newId(),
          revision: 1,
          addedRevision: dataRevision,
          ...entered.value,
        };
        await db.encounters.add(encounter);
        return { kind: "write", value: encounter };
      });
    },
    editEncounter(input) {
      return change(input, async ({ id, revision, addedRevision, date }) => {
        const entered = validateSexualEncounter({ ...input.details, date });
        if (entered.kind === "invalid") {
          return entered;
        }
        const encounter = {
          id,
          revision: revision + 1,
          addedRevision,
          ...entered.value,
        };
        await db.encounters.put(encounter);
        return { kind: "write", value: encounter };
      });
    },
    deleteEncounter(input) {
      return change(input, async ({ id }) => {
        await db.encounters.delete(id);
        return { kind: "write", value: { id } };
      });
    },
  };
}
