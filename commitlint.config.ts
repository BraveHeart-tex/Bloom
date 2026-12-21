import {
  issueScopeRule,
  noTrailersRule,
} from "./scripts/lib/commit-message.ts";
import { systemRunner } from "./scripts/lib/runner.ts";

const parseTrailers = (message: string) =>
  systemRunner.text(
    "git",
    ["interpret-trailers", "--parse", "--no-divider"],
    message,
  );

export default {
  extends: ["@commitlint/config-conventional"],
  defaultIgnores: false,
  plugins: [
    {
      rules: {
        "issue-scope": ({ scope }: { scope?: string | null }) =>
          issueScopeRule(scope),
        "no-trailers": ({ raw }: { raw?: string | null }) =>
          noTrailersRule(raw ?? "", parseTrailers),
      },
    },
  ],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "docs",
        "chore",
        "style",
        "refactor",
        "ci",
        "test",
        "revert",
        "perf",
        "security",
      ],
    ],
    "scope-empty": [2, "never"],
    "scope-case": [0],
    "issue-scope": [2, "always"],
    "no-trailers": [2, "always"],
  },
};
