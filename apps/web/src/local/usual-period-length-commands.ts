import { validateUsualPeriodLength } from "@bloom/domain";
import type { AccountDatabase } from "./databases";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext } from "./runner";

interface SetLength {
  readonly days: number;
}

export interface UsualPeriodLengthCommands {
  readonly setUsualPeriodLength: (
    input: SetLength,
  ) => Promise<CommandResult<SetLength>>;
  readonly clearUsualPeriodLength: () => Promise<
    CommandResult<{ readonly days: undefined }>
  >;
}

const key = "usual-period-length";

export async function readUsualPeriodLength(
  db: AccountDatabase,
): Promise<number | undefined> {
  const setting = await db.settings.get(key);
  return setting?.key === key ? setting.days : undefined;
}

export function usualPeriodLengthCommands(
  context: CommandContext,
): UsualPeriodLengthCommands {
  const { settings } = context.db;
  return {
    setUsualPeriodLength(input) {
      const entered = validateUsualPeriodLength(input.days);
      if (entered.kind === "invalid") {
        return Promise.resolve(entered);
      }
      return runCommand(context, async () => {
        const days = entered.value;
        await settings.put({ key, days });
        return { kind: "write", value: { days } };
      });
    },
    clearUsualPeriodLength() {
      return runCommand(context, async () => {
        await settings.delete(key);
        return { kind: "write", value: { days: undefined } };
      });
    },
  };
}
