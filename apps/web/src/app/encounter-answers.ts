import type { SexualEncounter } from "@bloom/domain";
import type { Choice } from "./day-choices.tsx";

export const activities = [
  { value: "solo", label: "Solo" },
  { value: "partnered", label: "Partnered" },
] as const satisfies readonly Choice<
  NonNullable<SexualEncounter["activityLabel"]>
>[];

export const orgasms = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Unsure" },
] as const satisfies readonly Choice<
  NonNullable<SexualEncounter["ownOrgasm"]>
>[];
