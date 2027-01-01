import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { useTaps } from "../use-taps.ts";
import { type Scene, shippedAccount } from "./story.ts";

const none: readonly string[] = [];

export function ShippedToday({
  scene,
  taps = none,
}: {
  readonly scene: Scene;
  readonly taps?: readonly string[];
}) {
  useTaps(taps);
  const account = shippedAccount(scene);
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
    </ShellFrame>
  );
}
