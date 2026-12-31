import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { checkQuick } from "./check-quick.ts";
import { withTurn } from "./test-queue.ts";
import { fakeQueue } from "./test-support/fake-queue.ts";

const fixture = {
  "package.json": `{ "type": "module" }\n`,
  "vitest.config.js": `export default {
  test: { projects: [{ test: { name: "tooling", include: ["{scripts,tests}/**/*.test.ts"] } }] },
};
`,
  "docs/guide.md": "# Guide\n",
  "apps/web/src/today.ts": "export const today = 1;\n",
  "scripts/lib/shared.ts": "export const shared = 1;\n",
  "scripts/tool.ts": `export { shared } from "./lib/shared.ts";\n`,
  "scripts/tool.test.ts": `import "./tool.ts";\n`,
  "scripts/other.test.ts": "export {};\n",
  "tests/worker-serves-web.test.ts": "export {};\n",
};

function repository(t: TestContext) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "bloom-check-quick-")));
  t.onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const write = (file: string, content: string) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), content);
  };
  const commit = () => {
    git("add", "-A");
    git(
      ...["-c", "core.hooksPath=/dev/null", "-c", "user.name=Fixture"],
      ...["-c", "user.email=fixture@example.com", "commit", "-qm", "Fixture"],
    );
    return git("rev-parse", "HEAD");
  };
  git("init", "-q");
  for (const [file, content] of Object.entries(fixture)) write(file, content);
  const base = commit();
  git("update-ref", "refs/remotes/origin/main", base);

  const { session } = fakeQueue(t).session(1);
  const check = async (
    statuses: Record<string, number> = {},
    select?: (files: readonly string[]) => Promise<string[]>,
  ) => {
    const started: string[] = [];
    const outcome = await checkQuick([], {
      cwd,
      session,
      ...(select ? { select } : {}),
      run: (step) => {
        const line = step.join(" ").replace(base, "<base>");
        started.push(line);
        return statuses[line] ?? 0;
      },
    });
    return { outcome, started };
  };
  return { check, commit, cwd, git, write };
}

const checks = [
  "pnpm lint:changed <base>",
  "pnpm typecheck",
  "pnpm knip",
  "pnpm outbound:check",
];
const selected = (...tests: string[]) => ["pnpm", "test", ...tests].join(" ");
const one = () => Promise.resolve(["scripts/tool.test.ts"]);

test("runs the checks and then the selected tests in order (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("scripts/tool.ts", "export {};\n");

  expect(await check({}, one)).toEqual({
    outcome: { status: 0 },
    started: [...checks, selected("scripts/tool.test.ts")],
  });
});

test("stops at the first failing step and exits with its code (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("scripts/tool.ts", "export {};\n");

  for (const [index, step] of checks.entries())
    expect(await check({ [step]: 7 }, one)).toEqual({
      outcome: { status: 7 },
      started: checks.slice(0, index + 1),
    });
  const tests = selected("scripts/tool.test.ts");
  expect((await check({ [tests]: 5 }, one)).outcome).toEqual({ status: 5 });
});

test("checks committed, uncommitted and untracked files, not deleted ones (spawns git)", async (t) => {
  const { check, commit, cwd, git, write } = repository(t);
  write("scripts/committed.ts", "export {};\n");
  commit();
  write("scripts/tool.ts", "export {};\n");
  write("scripts/staged file.ts", "export {};\n");
  git("add", "scripts/staged file.ts");
  write("scripts/untracked.ts", "export {};\n");
  rmSync(join(cwd, "scripts/other.test.ts"));
  let given: readonly string[] = [];

  const { started } = await check({}, (files) => {
    given = files;
    return Promise.resolve([]);
  });

  expect([...given].sort()).toEqual([
    "scripts/committed.ts",
    "scripts/staged file.ts",
    "scripts/tool.ts",
    "scripts/untracked.ts",
  ]);
  expect(started).toEqual(checks);
});

test("a changed file in scripts/lib/ runs the tooling tests that import it (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("scripts/lib/shared.ts", "export const shared = 2;\n");

  expect((await check()).started.at(-1)).toBe(selected("scripts/tool.test.ts"));
});

test("runs new and changed test files when no source file changed (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("scripts/other.test.ts", "export const changed = 1;\n");
  write("scripts/new.test.ts", "export {};\n");

  expect((await check()).started.at(-1)).toBe(
    selected("scripts/new.test.ts", "scripts/other.test.ts"),
  );
});

test("builds before a selected test that reads built files (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("tests/worker-serves-web.test.ts", "export const changed = 1;\n");
  const tests = selected("tests/worker-serves-web.test.ts");

  expect((await check()).started).toEqual([...checks, "pnpm build", tests]);
  const failed = await check({ "pnpm build": 3 });
  expect(failed.outcome.status).toBe(3);
  expect(failed.started).not.toContain(tests);
});

test("runs only pnpm verify:markdown for a Markdown-only change (spawns git)", async (t) => {
  const { check, write } = repository(t);
  write("docs/guide.md", "# Changed\n");
  write("docs/untracked.md", "# New\n");

  expect(await check({ "pnpm verify:markdown": 4 })).toEqual({
    outcome: { status: 4 },
    started: ["pnpm verify:markdown"],
  });
  write("scripts/tool.ts", "export {};\n");
  expect((await check({}, one)).started).not.toContain("pnpm verify:markdown");
});

test("runs nothing when nothing changed (spawns git)", async (t) => {
  const { outcome, started } = await repository(t).check();

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toMatch(/^Nothing changed/);
  expect(started).toEqual([]);
});

test("takes one queue turn for every step and gives it up on a failure (spawns git)", async (t) => {
  const { cwd, write } = repository(t);
  write("scripts/tool.ts", "export {};\n");
  const queue = fakeQueue(t);
  const next = queue.session(2);
  const events: string[] = [];
  const turns = new Set<string | undefined>();
  let waiting: Promise<unknown> | undefined;

  const outcome = await checkQuick([], {
    cwd,
    select: one,
    session: queue.session(1).session,
    run: async ([, recipe = ""], env) => {
      events.push(recipe);
      turns.add(env.BLOOM_TEST_QUEUE_TURN);
      waiting ??= withTurn(() => {
        events.push("next session");
        return Promise.resolve();
      }, next.session);
      await queue.clock.sleep(5_000);
      return recipe === "test" ? 6 : 0;
    },
  });
  await waiting;

  expect(outcome.status).toBe(6);
  expect(events).toEqual([
    ...["lint:changed", "typecheck", "knip", "outbound:check", "test"],
    "next session",
  ]);
  expect([...turns]).toEqual(["1"]);
});

test("a web change ends with the browser spec reminder (spawns git)", async (t) => {
  for (const file of ["src/today.ts", "browser-tests/today.spec.ts"]) {
    const { check, write } = repository(t);
    write(`apps/web/${file}`, "export {};\n");

    expect((await check({}, one)).outcome.stdout).toContain(
      "pnpm test:browser <spec>",
    );
  }
});

test("rejects arguments with its usage", async () => {
  const outcome = await checkQuick(["origin/main"]);
  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/^Usage: pnpm check:quick/);
});
