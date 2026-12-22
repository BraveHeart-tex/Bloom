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
import type { Validated } from "./validation";

export const activityLabels = ["solo", "partnered"] as const;
type ActivityLabel = (typeof activityLabels)[number];

export const orgasmAnswers = ["yes", "no", "unsure"] as const;
type OrgasmAnswer = (typeof orgasmAnswers)[number];

// CONSTRAINT: group kinds name the kind of method only, never its effectiveness or STI protection.
export const protectionMethodVocabularies = {
  1: {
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
  },
} as const;

type ProtectionMethodVocabularyVersion =
  keyof typeof protectionMethodVocabularies;

export const currentProtectionMethodVocabularyVersion: ProtectionMethodVocabularyVersion = 1;

type Vocabulary =
  (typeof protectionMethodVocabularies)[ProtectionMethodVocabularyVersion];

export type ProtectionMethod =
  Vocabulary["groups"][number]["methods"][number] | Vocabulary["exclusive"];

export interface SexualEncounter {
  readonly date: CalendarDate;
  readonly activityLabel?: ActivityLabel;
  readonly ownOrgasm?: OrgasmAnswer;
  readonly reportedProtectionMethods?: readonly ProtectionMethod[];
}

const encounterFields = [
  "date",
  "activityLabel",
  "ownOrgasm",
  "reportedProtectionMethods",
] as const;

export function validateSexualEncounter(
  input: unknown,
  vocabularyVersion: ProtectionMethodVocabularyVersion = currentProtectionMethodVocabularyVersion,
): Validated<SexualEncounter> {
  const fields = recordFields(input, encounterFields);
  if (fields.kind === "invalid") {
    return fields;
  }
  const vocabulary = protectionMethodVocabularies[vocabularyVersion];
  const methods: readonly ProtectionMethod[] = [
    ...vocabulary.groups.flatMap((group) => group.methods),
    vocabulary.exclusive,
  ];
  const date = requiredDate(fields.value.date, "date");
  const activityLabel = oneOf(
    fields.value.activityLabel,
    "activityLabel",
    activityLabels,
  );
  const ownOrgasm = oneOf(fields.value.ownOrgasm, "ownOrgasm", orgasmAnswers);
  const reportedProtectionMethods = selectionOf(
    fields.value.reportedProtectionMethods,
    "reportedProtectionMethods",
    methods,
    [vocabulary.exclusive],
  );
  if (
    date.kind === "invalid" ||
    activityLabel.kind === "invalid" ||
    ownOrgasm.kind === "invalid" ||
    reportedProtectionMethods.kind === "invalid"
  ) {
    return invalid(
      reasonsOf(date, activityLabel, ownOrgasm, reportedProtectionMethods),
    );
  }
  return valid(
    withoutAbsent({
      date: date.value,
      activityLabel: activityLabel.value,
      ownOrgasm: ownOrgasm.value,
      reportedProtectionMethods: reportedProtectionMethods.value,
    }),
  );
}
