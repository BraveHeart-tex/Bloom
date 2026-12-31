import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { type Session, withTurn } from "./test-queue.ts";
import { fakeQueue, gate } from "./test-support/fake-queue.ts";
import {
  fullSteps,
  jobSteps,
  runQueuedSteps,
  runSteps,
  verify,
} from "./verify.ts";

const order = [
  "pnpm install --frozen-lockfile",
  "pnpm format:check",
  "pnpm links:check",
  "pnpm typecheck",
  "pnpm types:check",
  "pnpm lint",
  "pnpm knip",
  "pnpm build",
  "pnpm bundle:check",
  "pnpm artifact:check",
  "pnpm outbound:check",
  "pnpm test",
  "pnpm test:browser",
];

function recorder(statuses: Record<string, number> = {}) {
  const started: string[] = [];
  const run = (step: string) => {
    started.push(step);
    return statuses[step] ?? 0;
  };
  return { started, run };
}

test("runs every step in order", async () => {
  const { started, run } = recorder();

  expect(await runSteps(fullSteps, run)).toBe(0);

  expect(started).toEqual(order);
});

test("stops at the first failing step with its exit code", async () => {
  const { started, run } = recorder({ "pnpm typecheck": 2, "pnpm lint": 1 });

  expect(await runSteps(fullSteps, run)).toBe(2);

  expect(started).toEqual(order.slice(0, 4));
});

const unchanged = () => undefined;

test("takes one turn for the Vitest and browser steps, which do not wait for it", async (t) => {
  const { session } = fakeQueue(t);
  const started: string[] = [];
  const others: Promise<unknown>[] = [];
  const run = async (step: string, env: NodeJS.ProcessEnv) => {
    if (step === "pnpm test")
      others.push(
        withTurn(() => {
          started.push("another session");
          return Promise.resolve();
        }, session(2).session),
      );
    if (step.startsWith("pnpm test"))
      await withTurn(() => Promise.resolve(), session(3, env).session);
    started.push(step);
    return 0;
  };

  expect(
    await runQueuedSteps(fullSteps, unchanged, run, session(1).session),
  ).toBe(0);
  await Promise.all(others);

  expect(started).toEqual([...order, "another session"]);
});

test("a step that fails before the tests never joins the queue", async (t) => {
  const { session } = fakeQueue(t);
  const { started, run } = recorder({ "pnpm lint": 1 });
  const place = () => {
    throw new Error("joined the queue");
  };

  expect(
    await runQueuedSteps(fullSteps, unchanged, run, {
      ...session(1).session,
      place,
    }),
  ).toBe(1);

  expect(started).toEqual(order.slice(0, 6));
});

test("stops before Vitest when files changed while it waited for its turn", async (t) => {
  const { session } = fakeQueue(t);
  const { started, run } = recorder();
  const holder = gate();
  const running = withTurn(() => holder.opened, session(1).session);
  const { session: waiting } = session(2);
  const changed = () => {
    throw new Error("Files changed");
  };

  const verify = runQueuedSteps(fullSteps, changed, run, {
    ...waiting,
    progress: holder.open,
  });

  await expect(verify).rejects.toThrow("Files changed");
  await running;
  expect(started).toEqual(order.slice(0, 11));
});

test("CI's jobs run every step between them, with the browser tests in three shards, and repeat only the install", () => {
  const install = "pnpm install --frozen-lockfile";
  const { "non-browser": nonBrowser, ...shards } = jobSteps;

  expect(shards).toEqual({
    "browser-1": [install, "pnpm test:browser --shard=1/3"],
    "browser-2": [install, "pnpm test:browser --shard=2/3"],
    "browser-3": [install, "pnpm test:browser --shard=3/3"],
  });
  expect(nonBrowser[0]).toBe(install);
  expect([...nonBrowser, "pnpm test:browser"].sort()).toEqual(
    [...fullSteps].sort(),
  );
});

const ciSession: Session = {
  env: { CI: "true" },
  pid: 1,
  place: () => {
    throw new Error("CI joined the queue");
  },
  processStart: () => undefined,
  clock: { now: () => 0, sleep: () => Promise.resolve() },
  progress: () => undefined,
};

test.each([
  { args: [], steps: order },
  { args: ["--job", "non-browser"], steps: order.slice(0, -1) },
  ...["1", "2", "3"].map((shard) => ({
    args: ["--job", `browser-${shard}`],
    steps: [
      "pnpm install --frozen-lockfile",
      `pnpm test:browser --shard=${shard}/3`,
    ],
  })),
])("pnpm verify $args runs its steps", async ({ args, steps }) => {
  const { started, run } = recorder();

  const outcome = await verify(args, {
    run,
    tree: () => "same",
    session: ciSession,
  });

  expect(outcome).toEqual({ status: 0 });
  expect(started).toEqual(steps);
});

test("fails when files changed while its steps ran, and keeps a failed step's exit code", async () => {
  const edited = (statuses?: Record<string, number>) => {
    const { started, run } = recorder(statuses);
    const tree = () => String(started.length);
    return verify([], { run, tree, session: ciSession });
  };

  const { status, stderr } = await edited();

  expect(status).toBe(1);
  expect(stderr).toContain("Files changed while pnpm verify ran");
  expect(await edited({ "pnpm lint": 3 })).toEqual({ status: 3 });
});

test.each([
  [["--job", "lint"]],
  [["--job", "toString"]],
  [["--job", "browser"]],
  [["browser-1"]],
])("refuses %j without running a step", async (args) => {
  const { started, run } = recorder();

  const { status, stderr } = await verify(args, { run });

  expect(status).toBe(1);
  expect(stderr).toContain("Usage: pnpm verify");
  expect(started).toEqual([]);
});

const provisioners = {
  node: /actions\/setup-node@|pnpm\/setup@/g,
  pnpm: /registry\.npmjs\.org\/@pnpm\/|pnpm\/(?:action-)?setup@|corepack|self-update|\bnpm (?:i|install|add)\b.*\bpnpm\b/g,
};

function provisioning(text: string) {
  return {
    node: text.match(provisioners.node)?.length ?? 0,
    pnpm: text.match(provisioners.pnpm)?.length ?? 0,
  };
}

test("every CI job installs the pinned Node and pnpm at most once, from one shared definition of each", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  ).replace(/^ *#.*\n/gm, "");
  const anchors = new Map(
    [...workflow.matchAll(/^ {6}- &(\w+)\n((?: {8}.*\n|\n)+)/gm)].map(
      ([, name, step]) => [name, step] as const,
    ),
  );
  const jobs = Object.fromEntries(
    (workflow.split(/^jobs:$/m)[1] ?? "")
      .split(/^ {2}(?=\w+:$)/m)
      .slice(1)
      .map((block) => [
        block.slice(0, block.indexOf(":")),
        provisioning(
          block.replace(
            /^ {6}- \*(\w+)$/gm,
            (alias, name: string) => anchors.get(name) ?? alias,
          ),
        ),
      ]),
  );
  const both = { node: 1, pnpm: 1 };

  expect(jobs).toEqual({
    select: { node: 1, pnpm: 0 },
    mode: { node: 0, pnpm: 0 },
    markdown: both,
    verify: both,
    non_browser: both,
    browser_1: both,
    browser_2: both,
    browser_3: both,
  });
  expect(provisioning(workflow)).toEqual(both);
  expect(workflow).not.toContain("pnpm/action-setup@");
});

test("the pnpm download retries a failed request", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  );
  const download = /^ *(curl .*registry\.npmjs\.org.*)$/m.exec(workflow)?.[1];

  expect(download).toMatch(/ --retry [1-9]\d* --retry-all-errors /);
});

test("main requires all browser shards before producing its artifact (spawns bash)", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  );
  const job = (name: string) =>
    workflow.split(`\n  ${name}:\n`)[1]?.split(/\n {2}\w+:\n/)[0] ?? "";

  for (const shard of ["1", "2", "3"]) {
    const browser = job(`browser_${shard}`);
    expect(browser).toContain("if: needs.select.outputs.mode == 'full'\n");
    expect(browser).toContain(`pnpm verify --job browser-${shard}`);
  }
  const main = job("verify");
  expect(main).toContain("needs: [select, browser_1, browser_2, browser_3]");
  expect(main).toContain("!cancelled()");
  expect(main).toContain("github.event_name != 'pull_request'");
  for (const shard of ["1", "2", "3"]) {
    expect(main).toContain(
      `BROWSER_${shard}: \u0024{{ needs.browser_${shard}.result }}`,
    );
    expect(main).toContain(`"$BROWSER_${shard}" == success`);
  }
  expect(main.indexOf("Confirm browser shards passed")).toBeLessThan(
    main.indexOf("pnpm verify --job non-browser"),
  );
  expect(main.indexOf("pnpm verify --job non-browser")).toBeLessThan(
    main.indexOf("Record the deploy artifact's hash"),
  );
  expect(main).not.toMatch(/- run: pnpm verify\n/);
  expect(main).toContain("uses: actions/upload-artifact@");

  const gate = /run: \|\n((?: {10}.+\n)+)/.exec(main)?.[1] ?? "";
  expect(gate).not.toBe("");
  const result = spawnSync(
    "bash",
    [
      "-c",
      `check_shards() {\n${gate}\n}
      for BROWSER_1 in success failure skipped cancelled; do
        for BROWSER_2 in success failure skipped cancelled; do
          for BROWSER_3 in success failure skipped cancelled; do
            expected=1
            if [[ "$BROWSER_1/$BROWSER_2/$BROWSER_3" == success/success/success ]]; then
              expected=0
            fi
            check_shards > /dev/null
            actual=$?
            if [[ "$actual" != "$expected" ]]; then exit 1; fi
          done
        done
      done`,
    ],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
});
