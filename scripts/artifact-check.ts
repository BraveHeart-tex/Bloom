import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

export const usage = `Usage: pnpm artifact:check [--dir <dir>]...

Checks the built deploy artifact, every file under apps/web/dist and apps/api/dist, and fails
naming each file and finding:

- remote scripts: an HTML script src, modulepreload or base URL on another origin, or a
  JavaScript import, importScripts, Worker, service worker registration or .js URL on one
- prohibited SDKs: analytics, session replay, tag manager and diagnostic SDKs, found by their
  hosts and globals in executable files and their package paths in source map sources
- secret-looking values in any file, source maps included: private and service-account keys,
  cloud, GitHub, Stripe, Slack and AI API tokens and JSON Web Tokens; values are never printed.
  Google API keys are not flagged: a Firebase web config key is a public identifier

Source maps are not executed, so only their sources and secrets are checked. It runs after
\`pnpm build\` in \`pnpm verify\`.

  --dir <dir>   check this directory instead of the defaults; repeat for more`;

const root = realpathSync(new URL("..", import.meta.url));

const defaults = ["apps/web/dist", "apps/api/dist"].map((dir) =>
  join(root, dir),
);

const scriptFiles = new Set([".js", ".mjs", ".cjs"]);
const markupFiles = new Set([".html", ".htm", ".svg"]);

const quote = String.raw`["'\x60]`;
const remote = String.raw`(?:https?:)?\/\/[\w.-]+\.[a-z]{2,}(?::\d+)?`;
const rest = String.raw`[^"'\x60\s]*`;
const url = String.raw`(${remote}(?:[/?#]${rest})?)`;
const scriptUrl = String.raw`(${remote}\/[^"'\x60\s?#]*\.[mc]?js(?:[?#]${rest})?)`;

const remoteScripts = [
  String.raw`\bimport\s*\(\s*${quote}${url}${quote}`,
  String.raw`(?:\bfrom|\bimport)\s*${quote}${url}${quote}`,
  String.raw`\bimportScripts\s*\(\s*${quote}${url}${quote}`,
  String.raw`\bnew\s+(?:Shared)?Worker\s*\(\s*${quote}${url}${quote}`,
  String.raw`\.register\s*\(\s*${quote}${url}${quote}`,
  String.raw`${quote}${scriptUrl}${quote}`,
].map((source) => new RegExp(source, "gi"));

const isRemote = (value: string) => /^(?:https?:)?\/\/[^/]/i.test(value);

interface Sdk {
  name: string;
  category: string;
  hosts?: string[];
  globals?: string[];
  packages?: string[];
}

const sdks: Sdk[] = [
  {
    name: "Google Analytics",
    category: "analytics",
    hosts: [
      "google-analytics.com",
      "analytics.google.com",
      "app-measurement.com",
    ],
    packages: ["react-ga", "react-ga4", "@firebase/analytics"],
  },
  {
    name: "Google Tag Manager",
    category: "tag manager",
    hosts: ["googletagmanager.com"],
  },
  {
    name: "Segment",
    category: "analytics",
    hosts: ["segment.com", "segment.io"],
    packages: ["@segment/"],
  },
  {
    name: "Mixpanel",
    category: "analytics",
    hosts: ["mixpanel.com"],
    packages: ["mixpanel-browser"],
  },
  {
    name: "Amplitude",
    category: "analytics",
    hosts: ["amplitude.com"],
    packages: ["@amplitude/", "amplitude-js"],
  },
  {
    name: "PostHog",
    category: "analytics",
    hosts: ["posthog.com"],
    packages: ["posthog-js"],
  },
  { name: "Plausible", category: "analytics", hosts: ["plausible.io"] },
  { name: "Heap", category: "analytics", hosts: ["heapanalytics.com"] },
  {
    name: "Vercel Analytics",
    category: "analytics",
    packages: ["@vercel/analytics", "@vercel/speed-insights"],
  },
  {
    name: "Microsoft Clarity",
    category: "session replay",
    hosts: ["clarity.ms"],
    packages: ["@microsoft/clarity"],
  },
  {
    name: "Hotjar",
    category: "session replay",
    hosts: ["hotjar.com", "hotjar.io"],
    globals: ["_hjSettings"],
    packages: ["@hotjar/"],
  },
  {
    name: "FullStory",
    category: "session replay",
    hosts: ["fullstory.com"],
    globals: ["_fs_namespace"],
    packages: ["@fullstory/"],
  },
  {
    name: "LogRocket",
    category: "session replay",
    hosts: ["logrocket.io", "lr-ingest.io", "lr-in.com"],
    packages: ["logrocket"],
  },
  {
    name: "OpenReplay",
    category: "session replay",
    hosts: ["openreplay.com"],
    packages: ["@openreplay/"],
  },
  {
    name: "Highlight",
    category: "session replay",
    hosts: ["highlight.io"],
    packages: ["@highlight-run/"],
  },
  {
    name: "Sentry",
    category: "diagnostics",
    hosts: ["sentry.io", "sentry-cdn.com"],
    globals: ["__SENTRY__"],
    packages: ["@sentry/"],
  },
  {
    name: "Datadog",
    category: "diagnostics",
    hosts: ["datadoghq.com", "datadoghq.eu", "browser-intake-datadoghq.com"],
    globals: ["DD_RUM", "DD_LOGS"],
    packages: ["@datadog/"],
  },
  {
    name: "New Relic",
    category: "diagnostics",
    hosts: ["nr-data.net", "newrelic.com"],
    globals: ["NREUM"],
    packages: ["newrelic", "@newrelic/"],
  },
  {
    name: "Bugsnag",
    category: "diagnostics",
    hosts: ["bugsnag.com"],
    packages: ["@bugsnag/"],
  },
  {
    name: "Rollbar",
    category: "diagnostics",
    hosts: ["rollbar.com"],
    packages: ["rollbar"],
  },
  {
    name: "Firebase Performance",
    category: "diagnostics",
    packages: ["@firebase/performance"],
  },
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

const hostPattern = (host: string) =>
  new RegExp(
    String.raw`(?:^|[^\w-])(?:[\w-]+\.)*${escape(host)}(?![\w-])`,
    "i",
  );

const globalPattern = (name: string) =>
  new RegExp(String.raw`\b${escape(name)}\b`);

const packagePattern = (name: string) =>
  new RegExp(
    String.raw`(?:^|/)node_modules/${escape(name)}${name.endsWith("/") ? "" : "(?:/|$)"}`,
  );

const secrets: [string, RegExp][] = [
  ["private key", /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  [
    "service-account key",
    /\\?"(?:type\\?"\s*:\s*\\?"service_account|private_key_id\\?"\s*:)/,
  ],
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_\w{22,}/],
  ["Stripe secret key", /\b[rs]k_(?:live|test)_[A-Za-z0-9]{16,}/],
  ["Slack token", /\bxox[abposr]-[A-Za-z0-9-]{10,}/],
  ["AI API key", /\bsk-(?:ant|proj)-[\w-]{20,}/],
  ["JSON Web Token", /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/],
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return entry.isFile() ? [path] : [];
  });
}

const attribute = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function markupScripts(text: string) {
  const urls: string[] = [];
  for (const [, tag = "", body = ""] of text.matchAll(
    /<(script|link|base)\b([^>]*)>/gi,
  )) {
    const attrs = new Map<string, string>();
    for (const [, name = "", ...values] of body.matchAll(attribute)) {
      attrs.set(name.toLowerCase(), values.find(Boolean) ?? "");
    }
    const kind = tag.toLowerCase();
    const rel = (attrs.get("rel") ?? "").toLowerCase().split(/\s+/);
    const as = (attrs.get("as") ?? "").toLowerCase();
    const target =
      kind === "script"
        ? (attrs.get("src") ?? attrs.get("href") ?? attrs.get("xlink:href"))
        : kind === "base" ||
            rel.includes("modulepreload") ||
            (["preload", "prefetch"].some((value) => rel.includes(value)) &&
              ["script", "worker", "serviceworker", "sharedworker"].includes(
                as,
              ))
          ? attrs.get("href")
          : undefined;
    if (target !== undefined && isRemote(target)) urls.push(target);
  }
  return urls;
}

function scriptUrls(text: string) {
  return remoteScripts.flatMap((pattern) =>
    [...text.matchAll(pattern)].map(([, found = ""]) => found),
  );
}

function sdkFindings(text: string) {
  return sdks.flatMap(({ name, category, hosts = [], globals = [] }) => {
    const marker =
      hosts.find((host) => hostPattern(host).test(text)) ??
      globals.find((global) => globalPattern(global).test(text));
    return marker === undefined
      ? []
      : [`prohibited SDK ${name} (${category}: ${marker})`];
  });
}

function mapFindings(text: string) {
  let sources: unknown;
  try {
    sources = (JSON.parse(text) as { sources?: unknown }).sources;
  } catch {
    return ["unreadable source map (not JSON)"];
  }
  const paths = Array.isArray(sources)
    ? sources.filter((source): source is string => typeof source === "string")
    : [];
  return sdks.flatMap(({ name, category, packages = [] }) => {
    const found = packages.find((pkg) =>
      paths.some((path) =>
        packagePattern(pkg).test(path.replaceAll("\\", "/")),
      ),
    );
    return found === undefined
      ? []
      : [`prohibited SDK ${name} (${category}: package ${found})`];
  });
}

function findings(path: string) {
  const text = readFileSync(path, "utf8");
  const extension = extname(path).toLowerCase();
  const found: string[] = [];
  if (scriptFiles.has(extension) || markupFiles.has(extension)) {
    const urls = [
      ...(markupFiles.has(extension) ? markupScripts(text) : []),
      ...scriptUrls(text),
    ];
    found.push(
      ...urls.map((url) => `remote script ${url}`),
      ...sdkFindings(text),
    );
  }
  if (extension === ".map") found.push(...mapFindings(text));
  for (const [kind, pattern] of secrets) {
    if (pattern.test(text)) found.push(`secret-looking value (${kind})`);
  }
  return [...new Set(found)];
}

function shown(dir: string, path: string) {
  const inRepo = relative(root, path);
  const base = inRepo.startsWith("..") ? relative(dir, path) : inRepo;
  return base.split(sep).join("/");
}

export function artifactCheck({
  dirs = defaults,
}: {
  dirs?: string[];
}): Outcome {
  try {
    const found: string[] = [];
    let count = 0;
    for (const dir of dirs) {
      if (!existsSync(dir)) {
        return {
          status: 1,
          stderr: `${shown(dir, dir) || dir} is missing. Build the artifact first (pnpm build).`,
        };
      }
      const base = realpathSync(dir);
      const paths = files(base).sort();
      if (paths.length === 0) {
        return {
          status: 1,
          stderr: `${shown(base, base) || dir} is empty. Build the artifact first (pnpm build).`,
        };
      }
      count += paths.length;
      for (const path of paths) {
        found.push(
          ...findings(path).map(
            (finding) => `  ${shown(base, path)}: ${finding}`,
          ),
        );
      }
    }
    if (found.length) {
      return {
        status: 1,
        stderr: [
          "The built artifact breaks the trusted-code rules:",
          ...found,
          "Serve scripts from the app origin only, add no analytics, replay, tag manager or diagnostic SDK, and keep secrets in Worker secret bindings (ADR 0004).",
        ].join("\n"),
      };
    }
    return {
      status: 0,
      stdout: `The built artifact has no remote scripts, prohibited SDKs or secret-looking values (${String(count)} file${count === 1 ? "" : "s"}).`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values } = parseArgs({
      args,
      options: { dir: { type: "string", multiple: true } },
    });
    return artifactCheck(values.dir === undefined ? {} : { dirs: values.dir });
  });
}
