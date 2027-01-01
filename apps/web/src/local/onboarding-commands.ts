import type { AccountDatabase } from "./databases";
import { readLength } from "./length-commands";
import type { CommandResult } from "./results";
import { runCommand } from "./runner";
import type { CommandContext } from "./runner";

export interface OnboardingCommands {
  readonly closeOnboarding: () => Promise<
    CommandResult<{ readonly closed: true }>
  >;
}

export async function isOnboardingDue(db: AccountDatabase): Promise<boolean> {
  return (
    (await db.periods.count()) === 0 &&
    (await readLength(db, "usual-period-length")) === undefined &&
    (await readLength(db, "cycle-length")) === undefined &&
    (await db.meta.get("onboarding")) === undefined
  );
}

export function onboardingCommands(
  context: CommandContext,
): OnboardingCommands {
  const { meta } = context.db;
  return {
    closeOnboarding: () =>
      runCommand(context, async () => {
        const isClosed = (await meta.get("onboarding")) !== undefined;
        if (!isClosed) await meta.put({ key: "onboarding" });
        return {
          kind: isClosed ? "same-revision" : "write",
          value: { closed: true },
        };
      }),
  };
}
