import { today } from "@bloom/domain";
import type { CalendarDate, DeviceClock } from "@bloom/domain";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext } from "./runner";

export interface CheckInCommands {
  readonly answerNotYet: () => Promise<
    CommandResult<{ readonly date: CalendarDate }>
  >;
}

export function checkInCommands(
  context: CommandContext,
  clock: DeviceClock,
): CheckInCommands {
  return {
    answerNotYet: () =>
      runCommand(context, async () => {
        const date = today(clock);
        await context.db.forecastState.put({
          output: "check-in",
          answer: "not-yet",
          date,
        });
        return { kind: "same-revision", value: { date } };
      }),
  };
}
