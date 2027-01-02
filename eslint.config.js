import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import vitest from "@vitest/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { boundedTests } from "./scripts/eslint/bounded-tests.ts";
import { designTokens } from "./scripts/eslint/design-tokens.ts";
import { jsxA11yRecommended } from "./scripts/eslint/jsx-a11y.ts";
import { motionValues } from "./scripts/eslint/motion-values.ts";
import { noComments } from "./scripts/eslint/no-comments.ts";
import { noIgnoredResult } from "./scripts/eslint/no-ignored-result.ts";

const bloom = {
  rules: {
    "bounded-tests": boundedTests,
    "design-tokens": designTokens,
    "motion-values": motionValues,
    "no-comments": noComments,
    "no-ignored-result": noIgnoredResult,
  },
};

// Motion the tickets of #757 still replace: #761 removes the drawer, #763 the button and the switch.
const motionExceptions = [
  "apps/web/src/ui/drawer.tsx",
  "apps/web/src/ui/button.tsx",
  "apps/web/src/ui/switch.tsx",
];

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

const designLab = [
  {
    regex: String.raw`(^|/)lab(/|$)`,
    message:
      "The design lab in apps/web/lab/ is development-only; apps/web/src/ never imports it.",
  },
];

const testCode = [
  {
    regex: String.raw`(^|/)test-support(/|$)`,
    message:
      "Shipped web code imports no test-support/ module; only tests and test support do.",
  },
  {
    regex:
      "^(@testing-library|@playwright/test|axe-core|fake-indexeddb|fast-check|jsdom|vitest)(/|$)",
    message:
      "Shipped web code imports no test package; only tests and test support do.",
  },
];

/**
 * @param {string} name
 * @param {{ files: string, ignores?: string[] }} area
 * @param {({ message: string } & ({ group: string[] } | { regex: string }))[]} patterns
 * @returns {import("eslint").Linter.Config[]}
 */
const webImports = (name, { files, ignores = [] }, patterns) => [
  {
    name: `bloom/${name}`,
    files: [files],
    ignores,
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...patterns, ...testCode] },
      ],
    },
  },
  {
    name: `bloom/${name}-tests`,
    files: ["**/*.test.{ts,tsx}", "**/test-support/**"].map((tests) => [
      files,
      tests,
    ]),
    ignores,
    rules: { "no-restricted-imports": ["error", { patterns }] },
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
  { property: "Now" },
].map((restriction) => ({ ...restriction, message: compositionRootsOnly }));

const dateConstruction = ["NewExpression", "CallExpression"].map((call) => ({
  selector: `${call}[callee.name='Date']`,
  message: compositionRootsOnly,
}));

const databaseBinding = {
  property: "DB",
  message:
    "ADR 0011: only apps/api/src/store/ reads env.DB; call the store instead.",
};

/** @param {string} selector */
const requestBody = (selector) => ({
  selector,
  message:
    "ADR 0011: only route() in apps/api/src/http/route.ts reads a request body; take the validated input as the handler's parameter.",
});

const bodyMethods = "/^(json|text|formData|arrayBuffer|blob|bytes)$/";
const bodyReads = [
  `CallExpression[callee.property.name=${bodyMethods}]`,
  `CallExpression[callee.property.value=${bodyMethods}]`,
].map(requestBody);
const bodyStreams = [
  "MemberExpression[property.name='body']",
  "ObjectPattern > Property[key.name='body']",
].map(requestBody);
const requestBodies = [...bodyReads, ...bodyStreams];

const rawResponses = [
  "NewExpression[callee.name='Response']",
  "NewExpression[callee.property.name='Response']",
  "CallExpression[callee.object.name='Response']",
  "CallExpression[callee.object.property.name='Response']",
].map((selector) => ({
  selector,
  message:
    "ADR 0011: only route() in apps/api/src/http/route.ts builds responses, so each one has the security headers; return a Reply instead.",
}));

const domainAmbientInputs = [
  { property: "Now" },
  { object: "Math", property: "random" },
  { object: "performance", property: "now" },
].map((restriction) => ({
  ...restriction,
  message:
    "Domain reads no ambient time or randomness: take the value or a DeviceClock as a parameter.",
}));

const domainSyntax = [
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
];

const forgedDates = [
  {
    selector:
      ":matches(TSAsExpression, TSTypeAssertion) > .typeAnnotation Identifier[name='CalendarDate']",
    message:
      "A cast forges a CalendarDate that was never checked: call parseCalendarDate or another @bloom/domain function that returns one.",
  },
];

/** @param {string[]} paths @param {string} names */
const anyNamed = (paths, names) =>
  `:matches(${paths.map((path) => `[${path}.name=/^(${names})$/]`).join(", ")})`;

const memberOwners = ["object", "object.object", "object.object.object"];

const snapshots = [
  {
    selector:
      "MemberExpression[property.name=/^(toMatch(Inline|File|Aria)?Snapshot|toThrowErrorMatching(Inline)?Snapshot|toHaveScreenshot)$/]",
    message:
      "A snapshot is accepted without stating what must hold: assert the specific behavior.",
  },
];

const nativeDialog = {
  selector: "JSXOpeningElement[name.name='dialog']",
  message:
    "DESIGN.md, Sheets: build a sheet on the shared Drawer from #ui/drawer instead of a native <dialog>.",
};

const vitestShortcuts = [
  {
    selector: `MemberExpression[property.name=/^(skipIf|runIf|todo|fails)$/]${anyNamed(memberOwners, "test|it|describe")}`,
    message:
      "A test runs everywhere and passes: fix or delete it instead of disabling it.",
  },
  {
    selector: `CallExpression${anyNamed(["callee", "callee.object", "callee.object.object", "callee.callee.object", "callee.callee.object.object"], "test|it|describe")} > ObjectExpression > Property[key.name='fails']`,
    message:
      "A test runs everywhere and passes: fix or delete it instead of expecting it to fail.",
  },
  ...snapshots,
];

const playwrightShortcuts = [
  {
    selector: `MemberExpression[property.name=/^(skip|fixme|fail|only)$/]${anyNamed(memberOwners, "test")}`,
    message:
      "A browser test runs on every run and passes: fix or delete it instead of skipping, focusing or expecting it to fail.",
  },
  ...snapshots,
];

const webStorage = ["localStorage", "sessionStorage", "indexedDB"].map(
  (name) => ({
    name,
    message:
      "Only apps/web/src/local/ uses browser storage; call the local command/query interface instead.",
  }),
);
const cacheStorage = [
  {
    name: "caches",
    message:
      "Only apps/web/src/pwa/ and apps/web/src/local/ use Cache Storage.",
  },
];
const fetching = [
  {
    name: "fetch",
    message:
      "Only apps/web/src/api/ and apps/web/src/pwa/ call fetch; use the API client instead.",
  },
];
const otherTransportMessage =
  "Web code reaches the network only through fetch in apps/web/src/api/ and apps/web/src/pwa/.";
const otherTransports = ["XMLHttpRequest", "WebSocket", "EventSource"].map(
  (name) => ({ name, message: otherTransportMessage }),
);
const beacons = [{ property: "sendBeacon", message: otherTransportMessage }];
const cookies = [
  {
    property: "cookie",
    message:
      "Web code reads and writes no cookies; the session cookie is HttpOnly and set by the API.",
  },
];

/** @param {{ name: string, message: string }[][]} globals @returns {import("eslint").Linter.RulesRecord} */
const webGlobals = (...globals) => ({
  "no-restricted-globals": [
    "error",
    { globals: globals.flat(), checkGlobalObject: true },
  ],
});

const testAssertions = [
  "expect",
  "expectTypeOf",
  "expectAccessible",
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
    name: "bloom/forged-dates",
    files: ["apps/**", "packages/**"],
    rules: { "no-restricted-syntax": ["error", ...forgedDates] },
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
      "no-restricted-properties": ["error", ...domainAmbientInputs],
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
      "no-restricted-syntax": ["error", ...domainSyntax, ...forgedDates],
    },
  },
  {
    name: "bloom/calendar-date-constructor",
    files: ["packages/domain/src/calendar-date.ts"],
    rules: { "no-restricted-syntax": ["error", ...domainSyntax] },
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
  webImports(
    "web-boundary",
    {
      files: "apps/web/src/**",
      ignores: ["apps/web/src/local/**", "apps/web/src/reminders/**"],
    },
    [...reminderInstructions, ...localStore, ...designLab],
  ),
  webImports("web-lab-boundary", { files: "apps/web/lab/**" }, [
    ...reminderInstructions,
    ...localStore,
  ]),
  {
    name: "bloom/web-component-test-boundary",
    files: ["apps/web/src/**/*.test.tsx"],
    ignores: ["apps/web/src/local/**", "apps/web/src/reminders/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...reminderInstructions,
            ...designLab,
            ...localStore.map((pattern) =>
              pattern.regex === undefined
                ? pattern
                : {
                    ...pattern,
                    regex: String.raw`(^|/)local/(?!test-support/[\w-]+$).`,
                  },
            ),
          ],
        },
      ],
    },
  },
  webImports("web-local-boundary", { files: "apps/web/src/local/**" }, [
    ...reminderInstructions,
    ...designLab,
  ]),
  webImports("web-reminders-boundary", { files: "apps/web/src/reminders/**" }, [
    ...localStore,
    ...designLab,
  ]),
  {
    name: "bloom/composition-roots",
    files: ["apps/**"],
    ignores: ["apps/web/src/local/local-store.ts", "apps/api/src/index.ts"],
    rules: {
      "no-restricted-properties": ["error", ...clockAndRandomness],
      "no-restricted-syntax": ["error", ...dateConstruction, ...forgedDates],
    },
  },
  {
    name: "bloom/web-sheets",
    files: ["apps/web/src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...dateConstruction,
        ...forgedDates,
        nativeDialog,
      ],
    },
  },
  {
    name: "bloom/api-database",
    files: ["apps/api/src/**"],
    ignores: ["apps/api/src/store/**"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...clockAndRandomness,
        databaseBinding,
      ],
    },
  },
  {
    name: "bloom/api-raw-requests",
    files: ["apps/api/src/**"],
    ignores: ["apps/api/src/http/route.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...dateConstruction,
        ...forgedDates,
        ...requestBodies,
        ...rawResponses,
      ],
    },
  },
  {
    name: "bloom/api-composition-root",
    files: ["apps/api/src/index.ts"],
    rules: {
      "no-restricted-properties": ["error", databaseBinding],
      "no-restricted-syntax": [
        "error",
        ...forgedDates,
        ...requestBodies,
        ...rawResponses,
      ],
    },
  },
  {
    name: "bloom/api-security-headers",
    files: ["apps/api/src/security-headers.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...dateConstruction,
        ...forgedDates,
        ...bodyReads,
      ],
    },
  },
  {
    name: "bloom/api-google-replies",
    files: ["apps/api/src/auth/google.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...dateConstruction,
        ...forgedDates,
        ...rawResponses,
      ],
    },
  },
  {
    name: "bloom/api-test-support",
    files: ["apps/api/src/**/test-support/**"],
    rules: {
      "no-restricted-syntax": ["error", ...dateConstruction, ...forgedDates],
    },
  },
  {
    name: "bloom/web-global-objects",
    files: ["apps/web/src/**", "apps/web/lab/**"],
    languageOptions: { globals: { window: "readonly", self: "readonly" } },
  },
  {
    name: "bloom/web-storage-and-network",
    files: ["apps/web/src/**", "apps/web/lab/**"],
    ignores: ["apps/web/src/local/**"],
    rules: {
      ...webGlobals(webStorage, cacheStorage, fetching, otherTransports),
      "no-restricted-properties": [
        "error",
        ...clockAndRandomness,
        ...cookies,
        ...beacons,
      ],
    },
  },
  {
    name: "bloom/web-local-network",
    files: ["apps/web/src/local/**"],
    rules: {
      ...webGlobals(fetching, otherTransports),
      "no-restricted-properties": ["error", ...clockAndRandomness, ...beacons],
    },
  },
  {
    name: "bloom/web-composition-root-network",
    files: ["apps/web/src/local/local-store.ts"],
    rules: { "no-restricted-properties": ["error", ...beacons] },
  },
  {
    name: "bloom/web-api-storage-and-network",
    files: ["apps/web/src/api/**"],
    rules: webGlobals(webStorage, cacheStorage, otherTransports),
  },
  {
    name: "bloom/web-pwa-storage-and-network",
    files: ["apps/web/src/pwa/**"],
    rules: webGlobals(webStorage, otherTransports),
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
    name: "bloom/no-ignored-result",
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { bloom },
    rules: { "bloom/no-ignored-result": "error" },
  },
  {
    ...reactHooks.configs.flat.recommended,
    name: "bloom/react-hooks",
    files: ["apps/web/**/*.tsx"],
  },
  {
    ...jsxA11yRecommended,
    name: "bloom/jsx-a11y",
    files: ["apps/web/**/*.tsx"],
  },
  {
    name: "bloom/design-tokens",
    files: ["apps/web/src/**/*.tsx"],
    plugins: { bloom },
    rules: { "bloom/design-tokens": "error" },
  },
  {
    name: "bloom/motion-values",
    files: ["apps/web/src/**/*.{ts,tsx}"],
    ignores: [
      "apps/web/src/motion/motion-values.ts",
      "**/*.test.{ts,tsx}",
      "**/test-support/**",
      ...motionExceptions,
    ],
    plugins: { bloom },
    rules: { "bloom/motion-values": "error" },
  },
  {
    name: "bloom/bounded-tests",
    files: ["**/*.{test,spec}.{ts,tsx}", "**/test-support/**/*.{ts,tsx}"],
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
      "no-restricted-syntax": ["error", ...vitestShortcuts, ...forgedDates],
    },
  },
  {
    name: "bloom/app-test-shortcuts",
    files: ["apps/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...vitestShortcuts,
        ...dateConstruction,
        ...forgedDates,
        nativeDialog,
      ],
    },
  },
  {
    name: "bloom/browser-test-shortcuts",
    files: ["apps/web/browser-tests/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...playwrightShortcuts,
        ...dateConstruction,
        ...forgedDates,
      ],
    },
  },
);
