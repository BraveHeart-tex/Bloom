import { BuiltToday } from "../602/built-tab.tsx";
import { accountWith } from "../fixtures.ts";
import type { Scene } from "./story.ts";

const taps = ["How this is estimated"];

type Basis = NonNullable<
  Parameters<typeof accountWith>[0]["possibleStart"]
>["basis"];

export function BuiltExplanation({
  scene: { today, start, end, may },
  basis,
}: {
  readonly scene: Scene;
  readonly basis: Basis;
}) {
  const account = accountWith({
    today,
    periods: [end ? { start, end } : { start }],
    possibleStart: { first: may.from, last: may.to, basis },
  });
  return <BuiltToday account={account} taps={taps} />;
}
