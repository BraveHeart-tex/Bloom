import { spawnSync } from "node:child_process";
import {
  globSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";
import { accountsSql } from "./accounts-sql.ts";

const root = join(import.meta.dirname, "..");

function database() {
  const db = new DatabaseSync(":memory:");
  for (const path of globSync("apps/api/migrations/*.sql", {
    cwd: root,
  }).sort())
    db.exec(readFileSync(join(root, path), "utf8"));
  let ids = 0;
  const sync = (allowlist: unknown, environment = "dev") => {
    const outcome = accountsSql(["allowlist.json", environment], {
      readFile: () => JSON.stringify(allowlist),
      newId: () => `id-${String(++ids)}`,
    });
    db.exec(outcome.stdout ?? "");
    return outcome;
  };
  const accounts = () =>
    db
      .prepare("SELECT id, email, enabled FROM account ORDER BY email")
      .all()
      .map((row) => ({ ...row }));
  return { db, sync, accounts };
}

test("enables one environment's addresses in canonical form", () => {
  const { sync, accounts } = database();

  sync({
    dev: ["Ada@Example.com", "o'hara@example.com"],
    prod: ["x@y.example"],
  });

  expect(accounts()).toEqual([
    { id: "id-1", email: "ada@example.com", enabled: 1 },
    { id: "id-2", email: "o'hara@example.com", enabled: 1 },
  ]);
});

test("keeps an account's ID and Google subject when access is removed and restored", () => {
  const { db, sync, accounts } = database();
  const both = { dev: ["ada@example.com", "grace@example.com"] };
  sync(both);
  db.exec("UPDATE account SET google_subject = 'g' WHERE id = 'id-1'");

  sync({ dev: ["grace@example.com"] });
  const removed = accounts();
  sync(both);

  expect(removed).toContainEqual({
    id: "id-1",
    email: "ada@example.com",
    enabled: 0,
  });
  expect(
    db
      .prepare("SELECT id, enabled FROM account WHERE google_subject = 'g'")
      .get(),
  ).toEqual({ id: "id-1", enabled: 1 });
});

test("ends a removed account's sessions before restoring its access", () => {
  const { db, sync } = database();
  const both = { dev: ["ada@example.com", "grace@example.com"] };
  const sessions = () =>
    db
      .prepare("SELECT id_hash FROM session ORDER BY id_hash")
      .all()
      .map((row) => row.id_hash);
  sync(both);
  db.exec(
    "INSERT INTO session VALUES ('ada', 'id-1', 1000), ('grace', 'id-2', 1000)",
  );

  sync({ dev: ["grace@example.com"] });
  sync({ dev: ["grace@example.com"] });
  const whileRemoved = sessions();
  sync(both);

  expect(whileRemoved).toEqual(["ada", "grace"]);
  expect(sessions()).toEqual(["grace"]);
});

test.each([
  ["an unknown environment", { dev: ["ada@example.com"] }, "preview"],
  ["a missing list", { prod: ["ada@example.com"] }, "dev"],
  ["an empty list", { dev: [] }, "dev"],
  ["a malformed address", { dev: ["ada@example.com", "secret-value"] }, "dev"],
  ["a repeated address", { dev: ["a@example.com", "A@example.com"] }, "dev"],
])(
  "refuses %s without printing an address",
  (_name, allowlist, environment) => {
    const outcome = database().sync(allowlist, environment);

    expect(outcome.status).toBe(1);
    expect(outcome.stdout).toBeUndefined();
    expect(outcome.stderr).not.toMatch(/@|secret-value/);
  },
);

test("refuses a file that is not JSON without printing its text", () => {
  const outcome = accountsSql(["allowlist.json", "dev"], {
    readFile: () => '{"dev":[ada@example.com]}',
  });

  expect(outcome).toEqual({
    status: 1,
    stderr: "The allowlist is not valid JSON.",
  });
});

test("the command starts in Node and prints the SQL", () => {
  const folder = mkdtempSync(join(tmpdir(), "bloom-accounts-"));
  onTestFinished(() => {
    rmSync(folder, { recursive: true });
  });
  const allowlist = join(folder, "allowlist.json");
  writeFileSync(allowlist, JSON.stringify({ dev: ["Ada@Example.com"] }));

  const run = spawnSync(
    process.execPath,
    [join(root, "scripts/accounts-sql.ts"), allowlist, "dev"],
    { encoding: "utf8" },
  );

  expect(run).toMatchObject({ status: 0, stderr: "" });
  expect(run.stdout).toContain("'ada@example.com'");
});
