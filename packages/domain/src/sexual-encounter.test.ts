import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  activityLabels,
  currentProtectionMethodVocabularyVersion,
  orgasmAnswers,
  protectionMethodVocabularies,
  validateSexualEncounter,
} from "./index";
import { day } from "./test-support/calendar-dates";
import {
  disallowedValues,
  mixedProtectionSets,
  protectionMethodAnswers,
  selections,
  sexualEncounters,
  versionOneMethods,
} from "./test-support/logging-records";

const date = day("2024-05-10");

function encounterWith(fields: Record<string, unknown>) {
  return validateSexualEncounter({ date, ...fields });
}

function rejected(field: string, code: string) {
  return { kind: "invalid", reasons: [{ field, code }] };
}

describe("sexual encounter vocabulary", () => {
  test("version 1 lists the approved groups, labels and order", () => {
    expect(currentProtectionMethodVocabularyVersion).toBe(1);
    expect(protectionMethodVocabularies[1]).toEqual({
      groups: [
        {
          kind: "barrier",
          methods: [
            "condom",
            "internal-condom",
            "dental-dam",
            "diaphragm-or-cap",
          ],
        },
        {
          kind: "hormonal",
          methods: [
            "contraceptive-pill",
            "patch",
            "vaginal-ring",
            "injection",
            "implant",
            "hormonal-iud",
          ],
        },
        {
          kind: "non-hormonal",
          methods: [
            "copper-iud",
            "sterilization",
            "fertility-awareness-method",
            "withdrawal",
          ],
        },
        { kind: "after-sex", methods: ["emergency-contraception"] },
        { kind: "other", methods: ["other"] },
      ],
      exclusive: "no-method-used",
    });
  });
});

describe("sexual encounter details", () => {
  test.each([
    { field: "activityLabel", allowed: activityLabels },
    { field: "ownOrgasm", allowed: orgasmAnswers },
  ])(
    "$field accepts exactly its approved values",
    async ({ field, allowed }) => {
      await fc.assert(
        fc.property(fc.constantFrom(...allowed), (value) => {
          expect(encounterWith({ [field]: value })).toEqual({
            kind: "valid",
            value: { date, [field]: value },
          });
        }),
      );
      await fc.assert(
        fc.property(disallowedValues(allowed), (value) => {
          expect(encounterWith({ [field]: value })).toEqual(
            rejected(field, "not-an-allowed-value"),
          );
        }),
      );
    },
  );

  test("accepts any set of the version's methods, or exactly No method used", async () => {
    await fc.assert(
      fc.property(protectionMethodAnswers(), (reportedProtectionMethods) => {
        expect(encounterWith({ reportedProtectionMethods })).toEqual({
          kind: "valid",
          value: { date, reportedProtectionMethods },
        });
      }),
    );
  });

  test("returns methods in vocabulary order", async () => {
    await fc.assert(
      fc.property(
        selections(versionOneMethods).chain((set) =>
          fc.tuple(
            fc.constant(set),
            fc.shuffledSubarray(set, { minLength: set.length }),
          ),
        ),
        ([set, shuffled]) => {
          expect(
            encounterWith({ reportedProtectionMethods: shuffled }),
          ).toEqual({
            kind: "valid",
            value: { date, reportedProtectionMethods: set },
          });
        },
      ),
    );
  });

  test("rejects every set that mixes No method used with a method", async () => {
    await fc.assert(
      fc.property(mixedProtectionSets(), (reportedProtectionMethods) => {
        expect(encounterWith({ reportedProtectionMethods })).toEqual(
          rejected("reportedProtectionMethods", "mixed-exclusive-set"),
        );
      }),
    );
  });

  test("rejects methods outside the vocabulary version", async () => {
    await fc.assert(
      fc.property(
        fc.subarray([...versionOneMethods]),
        disallowedValues([...versionOneMethods, "no-method-used"]),
        (methods, other) => {
          expect(
            encounterWith({ reportedProtectionMethods: [...methods, other] }),
          ).toEqual(
            rejected("reportedProtectionMethods", "not-an-allowed-value"),
          );
        },
      ),
    );
    expect(encounterWith({ reportedProtectionMethods: ["prep"] })).toEqual(
      rejected("reportedProtectionMethods", "not-an-allowed-value"),
    );
  });

  test.each([
    { methods: [], code: "empty-set" },
    { methods: ["condom", "condom"], code: "duplicate-value" },
    { methods: "condom", code: "not-an-allowed-value" },
  ])("rejects the method set $methods", ({ methods, code }) => {
    expect(encounterWith({ reportedProtectionMethods: methods })).toEqual(
      rejected("reportedProtectionMethods", code),
    );
  });
});

describe("sexual encounter record", () => {
  test("only the date is required", () => {
    expect(validateSexualEncounter({ date: "2024-05-10" })).toEqual({
      kind: "valid",
      value: { date },
    });
  });

  test("omitted and explicit answers survive a serialize-then-validate round trip", async () => {
    await fc.assert(
      fc.property(sexualEncounters(), (encounter) => {
        const serialized: unknown = JSON.parse(JSON.stringify(encounter));
        expect(validateSexualEncounter(serialized)).toEqual({
          kind: "valid",
          value: encounter,
        });
      }),
    );
  });

  test.each([
    { field: "reportedProtectionMethods", value: ["no-method-used"] },
    { field: "ownOrgasm", value: "no" },
    { field: "ownOrgasm", value: "unsure" },
  ])(
    "explicit $value stays distinct from omitted $field",
    ({ field, value }) => {
      const answered = JSON.parse(
        JSON.stringify({ date, [field]: value }),
      ) as unknown;
      expect(validateSexualEncounter(answered)).toEqual({
        kind: "valid",
        value: { date, [field]: value },
      });
      expect(validateSexualEncounter({ date, [field]: undefined })).toEqual({
        kind: "valid",
        value: { date },
      });
    },
  );

  test("two encounters on one date validate independently", () => {
    const first = {
      date,
      activityLabel: "partnered",
      reportedProtectionMethods: ["condom"],
    };
    const second = { date, activityLabel: "solo", ownOrgasm: "yes" };
    expect(
      [first, second].map((input) => validateSexualEncounter(input)),
    ).toEqual([
      { kind: "valid", value: first },
      { kind: "valid", value: second },
    ]);
  });

  test.each([
    { input: null, reasons: [{ code: "not-a-record" }] },
    {
      input: { ownOrgasm: "yes" },
      reasons: [{ field: "date", code: "required" }],
    },
    {
      input: { date: "2024-13-01" },
      reasons: [{ field: "date", code: "not-a-calendar-date" }],
    },
    {
      input: { date: "2024-05-10", contraceptionStatus: "using" },
      reasons: [{ field: "contraceptionStatus", code: "unknown-field" }],
    },
    {
      input: {
        date: "2024-05-10",
        activityLabel: "intercourse",
        ownOrgasm: "maybe",
      },
      reasons: [
        { field: "activityLabel", code: "not-an-allowed-value" },
        { field: "ownOrgasm", code: "not-an-allowed-value" },
      ],
    },
  ])("rejects the record $input", ({ input, reasons }) => {
    expect(validateSexualEncounter(input)).toEqual({
      kind: "invalid",
      reasons,
    });
  });
});
