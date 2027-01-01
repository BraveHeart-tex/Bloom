import { contraceptionContextNotSet, evaluate } from "@bloom/domain";
import type {
  CalendarDate,
  PredictionContext,
  PredictionPolicies,
  PredictionResult,
  PredictionResults,
  Provenance,
} from "@bloom/domain";
import type {
  AccountDatabase,
  AccountMeta,
  Forecast,
  ForecastResults,
  StoredForecast,
} from "./databases";
import type { CommandResult, QueryResult } from "./results";
import { markRemindersPending, runCommand } from "./runner";
import type { CommandContext, CommandProbes, Outcome } from "./runner";

const outputs = [
  "expectedPeriod",
  "estimatedOvulationDate",
  "fertileWindowEstimate",
  "estimatedCyclePhase",
] as const satisfies readonly (keyof ForecastResults)[];

async function invalidateForecast(
  db: AccountDatabase,
  dataRevision: number,
): Promise<void> {
  await db.forecastState.clear();
  await markRemindersPending(db, dataRevision);
}

export function runForecastInputCommand<T>(
  context: CommandContext,
  write: (dataRevision: number) => Promise<Outcome<T>>,
): Promise<CommandResult<T>> {
  return runCommand(context, async (dataRevision) => {
    const outcome = await write(dataRevision);
    if (outcome.kind === "write") {
      await invalidateForecast(context.db, dataRevision);
    }
    return outcome;
  });
}

async function readContext(db: AccountDatabase): Promise<PredictionContext> {
  const [contraception, pause, cycleLength, periodLength] =
    await db.settings.bulkGet([
      "contraception-context",
      "manual-prediction-pause",
      "cycle-length",
      "usual-period-length",
    ]);
  return {
    contraception:
      contraception?.key === "contraception-context"
        ? contraception.context
        : contraceptionContextNotSet,
    manualPause: pause?.key === "manual-prediction-pause" && pause.paused,
    ...(cycleLength?.key === "cycle-length"
      ? { setCycleLength: cycleLength.days }
      : {}),
    ...(periodLength?.key === "usual-period-length"
      ? { usualPeriodLength: periodLength.days }
      : {}),
  };
}

function withRevision(
  results: PredictionResults,
  inputDataRevision: number,
): ForecastResults {
  const add = <Estimate>(
    result: PredictionResult<Estimate>,
  ): PredictionResult<
    Estimate,
    Provenance & { readonly inputDataRevision: number }
  > =>
    result.kind === "available"
      ? {
          ...result,
          provenance: { ...result.provenance, inputDataRevision },
        }
      : result;
  return {
    expectedPeriod: add(results.expectedPeriod),
    estimatedOvulationDate: add(results.estimatedOvulationDate),
    fertileWindowEstimate: add(results.fertileWindowEstimate),
    estimatedCyclePhase: add(results.estimatedCyclePhase),
  };
}

interface ForecastQuery {
  readonly db: AccountDatabase;
  readonly whileOpen: <T>(
    mode: "r" | "rw",
    query: (meta: AccountMeta) => Promise<T>,
  ) => Promise<QueryResult<T>>;
  readonly policies: PredictionPolicies;
  readonly referenceDate: () => CalendarDate;
  readonly probes: CommandProbes;
}

export function forecastQuery({
  db,
  whileOpen,
  policies,
  referenceDate,
  probes,
}: ForecastQuery): () => Promise<QueryResult<Forecast>> {
  const madeByOtherPolicy = (stored: StoredForecast) => {
    if ("answer" in stored) {
      return false;
    }
    const output = outputs.find((name) => name === stored.output);
    return (
      output === undefined ||
      stored.policyId !== policies[output].id ||
      stored.policyVersion !== policies[output].version
    );
  };

  const publish = (
    results: Omit<Forecast, "notYetOn">,
    inputDataRevision: number,
  ) =>
    whileOpen("rw", async ({ dataRevision }): Promise<Forecast | undefined> => {
      if (dataRevision !== inputDataRevision) {
        return undefined;
      }
      if ((await db.forecastState.toArray()).some(madeByOtherPolicy)) {
        await invalidateForecast(db, dataRevision);
      }
      await db.forecastState.bulkPut(
        outputs.map((output) => ({
          output,
          policyId: policies[output].id,
          policyVersion: policies[output].version,
          inputDataRevision,
          result: results[output],
        })),
      );
      const checkIn = await db.forecastState.get("check-in");
      probes.afterPublishWrites?.();
      return checkIn !== undefined && "answer" in checkIn
        ? { ...results, notYetOn: checkIn.date }
        : results;
    });

  return async function readForecast(): Promise<QueryResult<Forecast>> {
    const state = await whileOpen("r", async ({ dataRevision }) => ({
      dataRevision,
      periods: await db.periods.orderBy("start").toArray(),
      gaps: await db.historyGaps.toArray(),
      context: await readContext(db),
    }));
    if (state.kind !== "read") {
      return state;
    }
    const { dataRevision, periods, gaps, context } = state.value;
    const results = {
      ...withRevision(
        evaluate(periods, gaps, context, referenceDate(), policies),
        dataRevision,
      ),
      isContraceptionSet: context.contraception.status !== undefined,
    };
    await probes.beforePublish?.();
    const published = await publish(results, dataRevision);
    if (published.kind !== "read") {
      return published;
    }
    return published.value === undefined
      ? readForecast()
      : { kind: "read", value: published.value };
  };
}
