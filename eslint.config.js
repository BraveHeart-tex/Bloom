import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import { noComments } from "./scripts/eslint/no-comments.ts";

/** @param {string[]} allowed */
const domainImports = (allowed) => ({
  regex: `^(?!\\.{1,2}/|(${allowed.join("|")})(/|$))`,
  message:
    "Domain imports only its own modules and temporal-polyfill: no React, Dexie, browser, network, transport schema or SDK.",
});

const domainGlobals = [
  "window",
  "self",
  "document",
  "navigator",
  "location",
  "history",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "caches",
  "crypto",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "Request",
  "Response",
  "Headers",
  "Notification",
  "BroadcastChannel",
  "postMessage",
].map((name) => ({
  name,
  message: "Domain uses no browser or network API.",
}));

const reminderInstructions = [
  {
    group: ["firebase", "firebase/**"],
    message: "Only apps/web/src/reminders/ talks to FCM.",
  },
  {
    regex: String.raw`(^@bloom/contracts/reminders|contracts/(src/)?reminders)(/|$)`,
    message:
      "Only apps/web/src/reminders/ uses the reminder-instruction contracts.",
  },
  {
    regex: String.raw`(^|/)reminders/.`,
    message:
      "Import the reminder coordinator from its root; its FCM adapter and internals stay in apps/web/src/reminders/.",
  },
];

const featureStore = [
  {
    group: ["dexie", "dexie/**", "dexie-*"],
    message: "Feature views use local commands and queries, never Dexie.",
  },
  {
    regex: String.raw`(^|/)local/.`,
    message:
      "Feature views import the local command/query interface from the local/ root only.",
  },
];

export default defineConfig(
  globalIgnores([
    "**/dist/",
    "**/.wrangler/",
    "**/node_modules/",
    ".claude/worktrees/",
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: "error",
      reportUnusedInlineConfigs: "error",
    },
  },
  {
    name: "bloom/no-comments",
    files: ["**/*.{ts,tsx,mts,cts}"],
    plugins: { bloom: { rules: { "no-comments": noComments } } },
    rules: { "bloom/no-comments": "error" },
  },
  {
    name: "bloom/worker-env-adapter",
    files: ["apps/api/src/env.d.ts"],
    rules: {
      "@typescript-eslint/no-empty-object-type": [
        "error",
        { allowInterfaces: "with-single-extends" },
      ],
    },
  },
  {
    name: "bloom/domain-boundary",
    files: ["packages/domain/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [domainImports(["temporal-polyfill"])] },
      ],
      "no-restricted-globals": ["error", ...domainGlobals],
    },
  },
  {
    name: "bloom/domain-test-boundary",
    files: [
      "packages/domain/**/*.test.ts",
      "packages/domain/**/test-support/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            domainImports(["temporal-polyfill", "vitest", "fast-check"]),
          ],
        },
      ],
    },
  },
  {
    name: "bloom/domain-production-code",
    files: ["packages/domain/**"],
    ignores: [
      "packages/domain/**/*.test.ts",
      "packages/domain/**/test-support/**",
    ],
    rules: {
      "no-restricted-globals": [
        "error",
        ...domainGlobals,
        {
          name: "Date",
          message:
            "Health dates are CalendarDate values with Temporal arithmetic: no Date parsing, Date.now or millisecond arithmetic.",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "BinaryExpression > CallExpression[callee.property.name=/^(getTime|valueOf)$/]",
          message:
            "No elapsed-millisecond date arithmetic: use the CalendarDate interface.",
        },
        {
          selector: "ImportExpression",
          message: "Domain loads no modules at runtime.",
        },
      ],
    },
  },
  {
    name: "bloom/api-boundary",
    files: ["apps/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: String.raw`^@bloom/(?!contracts(/|$))`,
              message:
                "The API imports only @bloom/contracts from the workspace.",
            },
            {
              regex: String.raw`^\.{1,2}/(.*/)?(web|packages|domain|local|backup)(/|$)`,
              message:
                "The API imports only @bloom/contracts from the workspace: never domain, local or backup code.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "bloom/web-reminder-boundary",
    files: ["apps/web/src/**"],
    ignores: ["apps/web/src/reminders/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: reminderInstructions }],
    },
  },
  {
    name: "bloom/feature-boundary",
    files: ["apps/web/src/features/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...reminderInstructions, ...featureStore] },
      ],
    },
  },
);
