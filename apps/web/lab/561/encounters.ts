import type { ProtectionMethod } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";
import { methodDrawings } from "./method-icons.tsx";

export interface Answers {
  readonly activity?: "solo" | "partnered" | undefined;
  readonly orgasm?: "yes" | "no" | "unsure" | undefined;
  readonly methods: readonly ProtectionMethod[];
}

export const day = date("2026-12-10");
const today = date("2026-12-22");

export const synthetic: Parameters<typeof accountWith>[0] = {
  today,
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
  logged: [
    { date: date("2026-12-10"), hasSpotting: true, hasOther: false },
    { date: date("2026-12-17"), hasSpotting: false, hasOther: true },
    { date: date("2026-12-18"), hasSpotting: true, hasOther: true },
  ],
  observations: [{ date: day, spotting: "spotting-noticed", mood: ["calm"] }],
};
export const account = accountWith(synthetic);
export const periods = [
  {
    id: "synthetic-period-1",
    revision: 1,
    start: date("2026-12-01"),
    end: date("2026-12-05"),
  },
];

export const blank: Answers = { methods: [] };
export const detailed: Answers = {
  activity: "partnered",
  orgasm: "yes",
  methods: ["condom", "contraceptive-pill"],
};
export const two: readonly Answers[] = [
  detailed,
  { activity: "solo", methods: [] },
];

export const activities = [
  { value: "solo", label: "Solo" },
  { value: "partnered", label: "Partnered" },
] as const;

export const orgasms = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Unsure" },
] as const;

export const nameOf = ({ activity }: Answers) =>
  activities.find(({ value }) => value === activity)?.label ?? "Encounter";

export function methodsText({ methods }: Answers) {
  const [first, second, ...others] = methods.map(
    (method) => methodDrawings[method].label,
  );
  const named = [first, second].filter(Boolean).join(", ");
  return others.length > 0
    ? `${named} and ${String(others.length)} more`
    : named;
}

export function orgasmText({ orgasm }: Answers) {
  const answer = orgasms.find(({ value }) => value === orgasm)?.label;
  return answer && `Orgasm: ${answer}`;
}
