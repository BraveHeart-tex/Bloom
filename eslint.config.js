import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import vitest from "@vitest/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { boundedTests } from "./scripts/eslint/bounded-tests.ts";
import { noComments } from "./scripts/eslint/no-comments.ts";

const bloom = {
  rules: { "bounded-tests": boundedTests, "no-comments": noComments },
};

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

const localStore = [
  {
    group: ["dexie", "dexie/**", "dexie-*"],
    message:
      "ADR 0011: Dexie is used only inside apps/web/src/local/; call the local command/query interface instead.",
  },
  {
    regex: String.raw`(^|/)local/.`,
    message:
      "ADR 0011: import the local command/query interface from the local/ root only; its databases and internals stay in apps/web/src/local/.",
  },
];

const compositionRootsOnly =
  "ADR 0011: the real clock and randomness are read only in the composition roots apps/web/src/local/local-store.ts and apps/api/src/index.ts and injected from there.";

const clockAndRandomness = [
  { object: "Date", property: "now" },
  { object: "Math", property: "random" },
  { object: "performance", property: "now" },
  { property: "randomUUID" },
  { property: "getRandomValues" },
].map((restriction) => ({ ...restriction, message: compositionRootsOnly }));

const testAssertions = [
  "expect",
  "expectTypeOf",
  "expectBlocked",
  "expectAllowed",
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
    plugins: { bloom },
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
    name: "bloom/web-boundary",
    files: ["apps/web/src/**"],
    ignores: ["apps/web/src/local/**", "apps/web/src/reminders/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...reminderInstructions, ...localStore] },
      ],
    },
  },
  {
    name: "bloom/web-local-boundary",
    files: ["apps/web/src/local/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: reminderInstructions }],
    },
  },
  {
    name: "bloom/web-reminders-boundary",
    files: ["apps/web/src/reminders/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: localStore }],
    },
  },
  {
    name: "bloom/composition-roots",
    files: ["apps/**"],
    ignores: ["apps/web/src/local/local-store.ts", "apps/api/src/index.ts"],
    rules: {
      "no-restricted-properties": ["error", ...clockAndRandomness],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message: compositionRootsOnly,
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message: compositionRootsOnly,
        },
      ],
    },
  },
  {
    name: "bloom/no-console",
    files: ["apps/**", "packages/**"],
    rules: { "no-console": "error" },
  },
  {
    name: "bloom/exhaustive-results",
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: false },
      ],
    },
  },
  {
    ...reactHooks.configs.flat.recommended,
    name: "bloom/react-hooks",
    files: ["apps/web/**/*.tsx"],
  },
  {
    name: "bloom/bounded-tests",
    files: ["**/*.{test,spec}.{ts,tsx}", "**/test-support/**/*.ts"],
    plugins: { bloom },
    rules: { "bloom/bounded-tests": "error" },
  },
  {
    name: "bloom/bounded-tooling-tests",
    files: ["scripts/**/*.test.ts", "scripts/test-support/**/*.ts"],
    rules: { "bloom/bounded-tests": ["error", { processes: true }] },
  },
  {
    name: "bloom/test-shortcuts",
    files: ["**/*.test.{ts,tsx}"],
    plugins: { vitest },
    rules: {
      "vitest/no-disabled-tests": "error",
      "vitest/no-focused-tests": "error",
      "vitest/expect-expect": [
        "error",
        { assertFunctionNames: testAssertions },
      ],
      "vitest/valid-expect": ["error", { maxArgs: 2 }],
      "vitest/no-conditional-expect": "error",
      "vitest/no-identical-title": "error",
      "vitest/no-standalone-expect": "error",
    },
  },
);
