import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

export default function payWorkerdFirstRun(): void {
  const { resolve } = createRequire(import.meta.url);
  const wranglerRequire = createRequire(resolve("wrangler"));
  const { default: installed } = wranglerRequire("workerd") as {
    default: string;
  };
  execFileSync(process.env.MINIFLARE_WORKERD_PATH ?? installed, ["--version"]);
}
