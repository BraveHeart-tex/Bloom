import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  dischargeDescriptors,
  energyValues,
  flowValues,
  moodValues,
  spottingValues,
  symptomIntensities,
  symptoms,
  validateDailyObservation,
} from "./index";
import type { DailyObservation } from "./index";
import { day } from "./test-support/calendar-dates";
import {
  dailyObservations,
  disallowedValues,
  dischargeAnswers,
  mixedDischargeSets,
  recordedDailyObservations,
  selections,
  symptomRecords,
} from "./test-support/logging-records";

const date = day("2024-05-10");

function observedWith(fields: Record<string, unknown>) {
  return validateDailyObservation({ date, ...fields });
}

function stored(observation: DailyObservation) {
  return { kind: "valid", value: { kind: "store", observation } };
}

function rejected(field: string, code: string) {
  return { kind: "invalid", reasons: [{ field, code }] };
}

describe("daily observation single-choice fields", () => {
  test.each([
    { field: "flow", allowed: flowValues },
    { field: "energy", allowed: energyValues },
    { field: "spotting", allowed: spottingValues },
  ])(
    "$field accepts exactly its approved values",
    async ({ field, allowed }) => {
      await fc.assert(
        fc.property(fc.constantFrom(...allowed), (value) => {
          expect(observedWith({ [field]: value })).toEqual(
            stored({ date, [field]: value }),
          );
        }),
      );
      await fc.assert(
        fc.property(disallowedValues(allowed), (value) => {
          expect(observedWith({ [field]: value })).toEqual(
            rejected(field, "not-an-allowed-value"),
          );
        }),
      );
    },
  );

  test("every spotting state coexists with every flow value", async () => {
    await fc.assert(
      fc.property(
        fc.option(fc.constantFrom(...flowValues), { nil: undefined }),
        fc.constantFrom(...spottingValues, undefined),
        (flow, spotting) => {
          const observation = {
            date,
            ...(flow === undefined ? {} : { flow }),
            ...(spotting === undefined ? {} : { spotting }),
          };
          expect(validateDailyObservation(observation)).toEqual(
            flow === undefined && spotting === undefined
              ? { kind: "valid", value: { kind: "delete", date } }
              : stored(observation),
          );
        },
      ),
    );
  });

  test("No flow with either spotting answer keeps both answers", () => {
    expect(
      observedWith({ flow: "no-flow", spotting: "spotting-noticed" }),
    ).toEqual(stored({ date, flow: "no-flow", spotting: "spotting-noticed" }));
    expect(
      observedWith({ flow: "no-flow", spotting: "no-spotting-noticed" }),
    ).toEqual(
      stored({ date, flow: "no-flow", spotting: "no-spotting-noticed" }),
    );
  });
});

describe("daily observation symptoms", () => {
  test("a symptom is present with an approved intensity or unspecified", async () => {
    await fc.assert(
      fc.property(symptomRecords(), (record) => {
        expect(observedWith({ symptoms: record })).toEqual(
          stored({ date, symptoms: record }),
        );
      }),
    );
  });

  test.each(["lower-back-pain", "leg-pain"])(
    "%s is stored with each intensity, alone and with every other symptom",
    (symptom) => {
      const others = {
        "cramps-pain": "severe",
        "lower-back-pain": "moderate",
        "leg-pain": "mild",
        headache: "unspecified",
        bloating: "mild",
        "breast-tenderness": "moderate",
      } as const;
      for (const intensity of symptomIntensities)
        for (const record of [
          { [symptom]: intensity },
          { ...others, [symptom]: intensity },
        ])
          expect(observedWith({ symptoms: record })).toEqual(
            stored({ date, symptoms: record }),
          );
    },
  );

  test("presence without an intensity is unspecified, never Mild", () => {
    expect(observedWith({ symptoms: { headache: "unspecified" } })).toEqual(
      stored({ date, symptoms: { headache: "unspecified" } }),
    );
    expect(symptomIntensities).toEqual([
      "unspecified",
      "mild",
      "moderate",
      "severe",
    ]);
  });

  test("any other intensity is rejected", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...symptoms),
        disallowedValues(symptomIntensities),
        (symptom, intensity) => {
          expect(observedWith({ symptoms: { [symptom]: intensity } })).toEqual(
            rejected(`symptoms.${symptom}`, "not-an-allowed-value"),
          );
        },
      ),
    );
  });

  test.each([
    {
      input: { nausea: "mild" },
      field: "symptoms.nausea",
      code: "unknown-field",
    },
    {
      input: { "Cramps/pain": "mild" },
      field: "symptoms.Cramps/pain",
      code: "unknown-field",
    },
    { input: {}, field: "symptoms", code: "empty-set" },
    { input: { headache: undefined }, field: "symptoms", code: "empty-set" },
    { input: ["headache"], field: "symptoms", code: "not-a-record" },
    { input: "headache", field: "symptoms", code: "not-a-record" },
    { input: null, field: "symptoms", code: "not-a-record" },
  ])("rejects the symptom record $input", ({ input, field, code }) => {
    expect(observedWith({ symptoms: input })).toEqual(rejected(field, code));
  });
});

describe("daily observation mood", () => {
  test("accepts any non-empty set of approved moods in vocabulary order", async () => {
    await fc.assert(
      fc.property(
        selections(moodValues).chain((set) =>
          fc.tuple(
            fc.constant(set),
            fc.shuffledSubarray(set, { minLength: set.length }),
          ),
        ),
        ([set, shuffled]) => {
          expect(observedWith({ mood: shuffled })).toEqual(
            stored({ date, mood: set }),
          );
        },
      ),
    );
  });

  test.each(["sensitive", "mood-swings"] as const)(
    "%s is stored alone and with every other mood",
    (mood) => {
      const every = [
        "happy",
        "calm",
        "neutral",
        "irritable",
        "anxious",
        "sad",
        "sensitive",
        "mood-swings",
      ] as const;
      for (const set of [[mood], every])
        expect(observedWith({ mood: set })).toEqual(
          stored({ date, mood: set }),
        );
    },
  );

  test("Neutral is an explicit value of its own", () => {
    expect(observedWith({ mood: ["neutral"] })).toEqual(
      stored({ date, mood: ["neutral"] }),
    );
  });

  test("rejects an empty set", () => {
    expect(observedWith({ mood: [] })).toEqual(rejected("mood", "empty-set"));
  });

  test("rejects a set with any unapproved member", async () => {
    await fc.assert(
      fc.property(
        fc.subarray([...moodValues]),
        disallowedValues(moodValues),
        (approved, other) => {
          expect(observedWith({ mood: [...approved, other] })).toEqual(
            rejected("mood", "not-an-allowed-value"),
          );
        },
      ),
    );
  });

  test("rejects a repeated member", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...moodValues), (mood) => {
        expect(observedWith({ mood: [mood, mood] })).toEqual(
          rejected("mood", "duplicate-value"),
        );
      }),
    );
  });

  test.each(["happy", null, { happy: true }])(
    "rejects the non-set %j",
    (mood) => {
      expect(observedWith({ mood })).toEqual(
        rejected("mood", "not-an-allowed-value"),
      );
    },
  );
});

describe("daily observation discharge", () => {
  test("accepts a descriptor set, exactly None noticed or exactly Not sure", async () => {
    await fc.assert(
      fc.property(dischargeAnswers(), (discharge) => {
        expect(observedWith({ discharge })).toEqual(
          stored({ date, discharge }),
        );
      }),
    );
    expect(dischargeDescriptors).toEqual([
      "sticky",
      "creamy",
      "watery",
      "stretchy-egg-white-like",
    ]);
  });

  test("rejects every set that mixes an exclusive answer with another choice", async () => {
    await fc.assert(
      fc.property(mixedDischargeSets(), (discharge) => {
        expect(observedWith({ discharge })).toEqual(
          rejected("discharge", "mixed-exclusive-set"),
        );
      }),
    );
  });

  test("rejects an empty set and unapproved members", async () => {
    expect(observedWith({ discharge: [] })).toEqual(
      rejected("discharge", "empty-set"),
    );
    await fc.assert(
      fc.property(
        disallowedValues([...dischargeDescriptors, "none-noticed", "not-sure"]),
        (other) => {
          expect(observedWith({ discharge: ["sticky", other] })).toEqual(
            rejected("discharge", "not-an-allowed-value"),
          );
        },
      ),
    );
  });
});

describe("daily observation record", () => {
  test("an observation with every field absent normalizes to a delete", () => {
    expect(validateDailyObservation({ date })).toEqual({
      kind: "valid",
      value: { kind: "delete", date },
    });
    expect(
      validateDailyObservation({
        date,
        flow: undefined,
        spotting: undefined,
        symptoms: undefined,
        mood: undefined,
        energy: undefined,
        discharge: undefined,
      }),
    ).toEqual({ kind: "valid", value: { kind: "delete", date } });
  });

  test("omitted and explicit answers survive a serialize-then-validate round trip", async () => {
    await fc.assert(
      fc.property(recordedDailyObservations(), (observation) => {
        const serialized: unknown = JSON.parse(JSON.stringify(observation));
        expect(validateDailyObservation(serialized)).toEqual(
          stored(observation),
        );
      }),
    );
  });

  test.each([
    { field: "flow", value: "no-flow" },
    { field: "spotting", value: "no-spotting-noticed" },
    { field: "discharge", value: ["none-noticed"] },
    { field: "discharge", value: ["not-sure"] },
  ])(
    "explicit $value stays distinct from omitted $field",
    ({ field, value }) => {
      const answered = JSON.parse(
        JSON.stringify({ date, energy: "usual", [field]: value }),
      ) as unknown;
      const omitted = JSON.parse(
        JSON.stringify({ date, energy: "usual" }),
      ) as unknown;
      expect(validateDailyObservation(answered)).toEqual(
        stored({ date, energy: "usual", [field]: value }),
      );
      expect(validateDailyObservation(omitted)).toEqual(
        stored({ date, energy: "usual" }),
      );
    },
  );

  test("every generated observation validates to a store or a delete of its own date", async () => {
    await fc.assert(
      fc.property(dailyObservations(), (observation) => {
        const result = validateDailyObservation(observation);
        expect(result).toEqual(
          Object.keys(observation).length === 1
            ? {
                kind: "valid",
                value: { kind: "delete", date: observation.date },
              }
            : stored(observation),
        );
      }),
    );
  });

  test.each([
    { input: null, reasons: [{ code: "not-a-record" }] },
    {
      input: { flow: "light" },
      reasons: [{ field: "date", code: "required" }],
    },
    {
      input: { date: "2024-02-30", flow: "light" },
      reasons: [{ field: "date", code: "not-a-calendar-date" }],
    },
    {
      input: { date: "2024-05-10", notes: "x" },
      reasons: [{ field: "notes", code: "unknown-field" }],
    },
    {
      input: { date: "2024-05-10", flow: "spotting", mood: [] },
      reasons: [
        { field: "flow", code: "not-an-allowed-value" },
        { field: "mood", code: "empty-set" },
      ],
    },
  ])("rejects the record $input", ({ input, reasons }) => {
    expect(validateDailyObservation(input)).toEqual({
      kind: "invalid",
      reasons,
    });
  });
});
