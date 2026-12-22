import * as fc from "fast-check";
import {
  activityLabels,
  dischargeDescriptors,
  energyValues,
  flowValues,
  moodValues,
  orgasmAnswers,
  protectionMethodVocabularies,
  spottingValues,
  symptomIntensities,
  symptoms,
} from "../index";
import type {
  DailyObservation,
  Discharge,
  ProtectionMethod,
  SexualEncounter,
  SymptomIntensity,
  Symptom,
} from "../index";
import { withoutAbsent } from "../validation";
import { calendarDates } from "./calendar-dates";

const optional = <T>(arbitrary: fc.Arbitrary<T>) =>
  fc.option(arbitrary, { nil: undefined, freq: 3 });

function inOrder<T>(allowed: readonly T[], values: readonly T[]): T[] {
  return allowed.filter((value) => values.includes(value));
}

export const selections = <T>(allowed: readonly T[]) =>
  fc
    .subarray([...allowed], { minLength: 1 })
    .map((values) => inOrder(allowed, values));

export const disallowedValues = (allowed: readonly string[]) =>
  fc
    .oneof(
      fc.anything(),
      fc.string(),
      fc
        .constantFrom(...allowed)
        .chain((value) =>
          fc.constantFrom(
            value.toUpperCase(),
            value.replaceAll("-", " "),
            ` ${value}`,
            `${value}s`,
          ),
        ),
      fc.constantFrom(null, "", "None", "unknown", "absent", true, 0, [], {}),
    )
    .filter(
      (value) =>
        value !== undefined &&
        !(typeof value === "string" && allowed.includes(value)),
    );

export const symptomRecords = () =>
  fc
    .dictionary(
      fc.constantFrom(...symptoms),
      fc.constantFrom(...symptomIntensities),
      {
        minKeys: 1,
      },
    )
    .map(
      (record) =>
        record as Readonly<Partial<Record<Symptom, SymptomIntensity>>>,
    );

const exclusiveDischargeAnswers = () =>
  fc.constantFrom<Discharge>(["none-noticed"], ["not-sure"]);

export const dischargeAnswers = (): fc.Arbitrary<Discharge> =>
  fc.oneof(selections(dischargeDescriptors), exclusiveDischargeAnswers());

export const mixedDischargeSets = () =>
  fc
    .tuple(
      fc.constantFrom("none-noticed", "not-sure"),
      fc.subarray([...dischargeDescriptors, "none-noticed", "not-sure"], {
        minLength: 1,
      }),
    )
    .map(([exclusive, others]) => [
      exclusive,
      ...others.filter((value) => value !== exclusive),
    ])
    .filter((set) => set.length > 1)
    .chain((set) => fc.shuffledSubarray(set, { minLength: set.length }));

const observationFields = () =>
  fc.record({
    flow: optional(fc.constantFrom(...flowValues)),
    spotting: optional(fc.constantFrom(...spottingValues)),
    symptoms: optional(symptomRecords()),
    mood: optional(selections(moodValues)),
    energy: optional(fc.constantFrom(...energyValues)),
    discharge: optional(dischargeAnswers()),
  });

export const dailyObservations = (): fc.Arbitrary<DailyObservation> =>
  fc
    .tuple(calendarDates(), observationFields())
    .map(([date, fields]) => withoutAbsent({ date, ...fields }));

export const recordedDailyObservations = () =>
  dailyObservations().filter(
    (observation) => Object.keys(observation).length > 1,
  );

const vocabularyOne = protectionMethodVocabularies[1];

export const versionOneMethods: readonly ProtectionMethod[] =
  vocabularyOne.groups.flatMap((group) => group.methods);

export const protectionMethodAnswers = (): fc.Arbitrary<
  readonly ProtectionMethod[]
> =>
  fc.oneof(
    selections(versionOneMethods),
    fc.constant([vocabularyOne.exclusive]),
  );

export const mixedProtectionSets = () =>
  fc.subarray([...versionOneMethods], { minLength: 1 }).chain((methods) =>
    fc.shuffledSubarray([...methods, vocabularyOne.exclusive], {
      minLength: methods.length + 1,
    }),
  );

export const sexualEncounters = (): fc.Arbitrary<SexualEncounter> =>
  fc
    .record({
      date: calendarDates(),
      activityLabel: optional(fc.constantFrom(...activityLabels)),
      ownOrgasm: optional(fc.constantFrom(...orgasmAnswers)),
      reportedProtectionMethods: optional(protectionMethodAnswers()),
    })
    .map(withoutAbsent);
