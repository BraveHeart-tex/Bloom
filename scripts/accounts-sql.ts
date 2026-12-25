import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { canonicalEmail } from "../packages/contracts/src/email.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

export const usage = `Usage: pnpm --silent accounts:sql <allowlist file> <dev|prod>

Prints the SQL that makes one environment's D1 accounts match the reviewed allowlist, a JSON file
kept outside the repository: {"dev":["<address>"],"prod":["<address>"]}. It enables each listed
address, in the canonical form sign-in compares, and disables every other account. A disabled
account keeps its ID and Google subject, so restoring access restores the same account, but ends
its earlier sessions: the person signs in again. It changes nothing itself: apply the output with
wrangler (docs/deployment.md, under Accounts). The output holds addresses: never commit or post
it. Refuses a file that is not JSON, an empty list, a malformed address and an address listed
twice, without printing an address.`;

interface Options {
  readFile?: (path: string) => string;
  newId?: () => string;
}

const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;

function parsed(text: string) {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error("The allowlist is not valid JSON.");
  }
}

function addresses(text: string, environment: string) {
  const list = parsed(text)[environment];
  if (!Array.isArray(list) || !list.length)
    throw new Error(`The allowlist has no addresses for ${environment}.`);
  const emails = list.map((entry: unknown, index) => {
    const email = canonicalEmail.safeParse(entry);
    if (!email.success)
      throw new Error(
        `Entry ${String(index + 1)} of ${environment} is not an email address.`,
      );
    return email.data;
  });
  const repeated = emails.findIndex((email, i) => emails.indexOf(email) !== i);
  if (repeated !== -1)
    throw new Error(
      `Entry ${String(repeated + 1)} of ${environment} repeats an earlier address.`,
    );
  return emails;
}

export function accountsSql(
  [file, environment, ...rest]: readonly string[],
  {
    readFile = (path) => readFileSync(path, "utf8"),
    newId = randomUUID,
  }: Options = {},
): Outcome {
  try {
    if (
      !file ||
      (environment !== "dev" && environment !== "prod") ||
      rest.length
    )
      throw new Error(usage);
    const emails = addresses(readFile(file), environment);
    const listed = emails.map(quoted).join(", ");
    return {
      status: 0,
      stdout: [
        `DELETE FROM session WHERE account_id IN (SELECT id FROM account WHERE enabled = 0 AND email IN (${listed}));`,
        ...emails.map(
          (email) =>
            `INSERT INTO account (id, email, enabled) VALUES (${quoted(newId())}, ${quoted(email)}, 1) ON CONFLICT (email) DO UPDATE SET enabled = 1;`,
        ),
        `UPDATE account SET enabled = 0 WHERE email NOT IN (${listed});`,
      ].join("\n"),
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => accountsSql(args));
}
