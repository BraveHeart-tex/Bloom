import type { CalendarDate } from "./calendar-date";
import {
  invalid,
  oneOf,
  reasonsOf,
  recordFields,
  requiredDate,
  selectionOf,
  valid,
  withoutAbsent,
} from "./validation";
import type { InvalidReason, Validated } from "./validation";

export const flowValues = ["no-flow", "light", "medium", "heavy"] as const;
type Flow = (typeof flowValues)[number];

export const spottingValues = [
  "spotting-noticed",
  "no-spotting-noticed",
] as const;
type Spotting = (typeof spottingValues)[number];

export const symptoms = [
  "cramps-pain",
  "lower-back-pain",
  "leg-pain",
  "headache",
  "bloating",
  "breast-tenderness",
] as const;
export type Symptom = (typeof symptoms)[number];

export const symptomIntensities = [
  "unspecified",
  "mild",
  "moderate",
  "severe",
] as const;
export type SymptomIntensity = (typeof symptomIntensities)[number];

export const moodValues = [
  "happy",
  "calm",
  "neutral",
  "irritable",
  "anxious",
  "sad",
  "sensitive",
  "mood-swings",
] as const;
type Mood = (typeof moodValues)[number];

export const energyValues = ["low", "usual", "high"] as const;
type Energy = (typeof energyValues)[number];

export const dischargeDescriptors = [
  "sticky",
  "creamy",
  "watery",
  "stretchy-egg-white-like",
] as const;
type DischargeDescriptor = (typeof dischargeDescriptors)[number];

const exclusiveDischargeAnswers = ["none-noticed", "not-sure"] as const;

export type Discharge =
  | readonly DischargeDescriptor[]
  | readonly ["none-noticed"]
  | readonly ["not-sure"];

export interface DailyObservation {
  readonly date: CalendarDate;
  readonly flow?: Flow;
  readonly spotting?: Spotting;
  readonly symptoms?: Readonly<Partial<Record<Symptom, SymptomIntensity>>>;
  readonly mood?: readonly Mood[];
  readonly energy?: Energy;
  readonly discharge?: Discharge;
}

type DailyObservationWrite =
  | { readonly kind: "store"; readonly observation: DailyObservation }
  | { readonly kind: "delete"; readonly date: CalendarDate };

const observationFields = [
  "date",
  "flow",
  "spotting",
  "symptoms",
  "mood",
  "energy",
  "discharge",
] as const;

export function loggedMarkers(observation: DailyObservation) {
  return {
    hasSpotting: observation.spotting === "spotting-noticed",
    hasSpottingAnswer: observation.spotting !== undefined,
    hasOther: observationFields.some((field) =>
      field === "spotting"
        ? observation.spotting === "no-spotting-noticed"
        : field !== "date" && observation[field] !== undefined,
    ),
  };
}

function validateSymptoms(
  input: unknown,
): Validated<DailyObservation["symptoms"]> {
  if (input === undefined) {
    return valid(undefined);
  }
  const fields = recordFields(input, symptoms, "symptoms");
  if (fields.kind === "invalid") {
    return fields;
  }
  const present = symptoms.filter(
    (symptom) => fields.value[symptom] !== undefined,
  );
  if (present.length === 0) {
    return invalid([{ field: "symptoms", code: "empty-set" }]);
  }
  const reasons: InvalidReason[] = [];
  const record: Partial<Record<Symptom, SymptomIntensity>> = {};
  for (const symptom of present) {
    const intensity = fields.value[symptom];
    if (
      typeof intensity === "string" &&
      (symptomIntensities as readonly string[]).includes(intensity)
    ) {
      record[symptom] = intensity as SymptomIntensity;
    } else {
      reasons.push({
        field: `symptoms.${symptom}`,
        code: "not-an-allowed-value",
      });
    }
  }
  return reasons.length > 0 ? invalid(reasons) : valid(record);
}

export function validateDailyObservation(
  input: unknown,
): Validated<DailyObservationWrite> {
  const fields = recordFields(input, observationFields);
  if (fields.kind === "invalid") {
    return fields;
  }
  const date = requiredDate(fields.value.date, "date");
  const flow = oneOf(fields.value.flow, "flow", flowValues);
  const spotting = oneOf(fields.value.spotting, "spotting", spottingValues);
  const symptomRecord = validateSymptoms(fields.value.symptoms);
  const mood = selectionOf(fields.value.mood, "mood", moodValues);
  const energy = oneOf(fields.value.energy, "energy", energyValues);
  const discharge = selectionOf(
    fields.value.discharge,
    "discharge",
    [...dischargeDescriptors, ...exclusiveDischargeAnswers],
    exclusiveDischargeAnswers,
  );
  if (
    date.kind === "invalid" ||
    flow.kind === "invalid" ||
    spotting.kind === "invalid" ||
    symptomRecord.kind === "invalid" ||
    mood.kind === "invalid" ||
    energy.kind === "invalid" ||
    discharge.kind === "invalid"
  ) {
    return invalid(
      reasonsOf(date, flow, spotting, symptomRecord, mood, energy, discharge),
    );
  }
  const observation: DailyObservation = withoutAbsent({
    date: date.value,
    flow: flow.value,
    spotting: spotting.value,
    symptoms: symptomRecord.value,
    mood: mood.value,
    energy: energy.value,
    discharge: discharge.value as Discharge | undefined,
  });
  return valid(
    Object.keys(observation).length === 1
      ? { kind: "delete", date: date.value }
      : { kind: "store", observation },
  );
}
