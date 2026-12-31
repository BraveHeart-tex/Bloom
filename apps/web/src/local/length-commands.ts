import {
  validateSetCycleLength,
  validateUsualPeriodLength,
} from "@bloom/domain";
import type { AccountDatabase, LengthSetting } from "./databases";
import { runForecastInputCommand } from "./forecast";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext } from "./runner";

interface SetLength {
  readonly days: number;
}

type SetCommand = (input: SetLength) => Promise<CommandResult<SetLength>>;
type ClearCommand = () => Promise<CommandResult<{ readonly days: undefined }>>;

export interface LengthCommands {
  readonly setUsualPeriodLength: SetCommand;
  readonly clearUsualPeriodLength: ClearCommand;
  readonly setCycleLength: SetCommand;
  readonly clearCycleLength: ClearCommand;
}

export async function readLength(
  db: AccountDatabase,
  key: LengthSetting["key"],
): Promise<number | undefined> {
  const setting = await db.settings.get(key);
  return setting && "days" in setting ? setting.days : undefined;
}

const runners = {
  "usual-period-length": runCommand,
  "cycle-length": runForecastInputCommand,
};

export function lengthCommands(context: CommandContext): LengthCommands {
  const { settings } = context.db;
  const set =
    (
      key: LengthSetting["key"],
      validate: typeof validateSetCycleLength,
    ): SetCommand =>
    (input) => {
      const entered = validate(input.days);
      if (entered.kind === "invalid") {
        return Promise.resolve(entered);
      }
      return runners[key](context, async () => {
        const days = entered.value;
        await settings.put({ key, days });
        return { kind: "write", value: { days } };
      });
    };
  const clear =
    (key: LengthSetting["key"]): ClearCommand =>
    () =>
      runners[key](context, async () => {
        await settings.delete(key);
        return { kind: "write", value: { days: undefined } };
      });
  return {
    setUsualPeriodLength: set("usual-period-length", validateUsualPeriodLength),
    clearUsualPeriodLength: clear("usual-period-length"),
    setCycleLength: set("cycle-length", validateSetCycleLength),
    clearCycleLength: clear("cycle-length"),
  };
}
