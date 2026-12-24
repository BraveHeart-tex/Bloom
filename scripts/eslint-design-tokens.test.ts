import { join } from "node:path";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");

const eslint = new ESLint({
  cwd: root,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
    linterOptions: { reportUnusedDisableDirectives: "off" },
  },
  ruleFilter: ({ ruleId }) => ruleId === "bloom/design-tokens",
});

async function messages(
  source: string,
  path = "apps/web/src/features/today/today.tsx",
): Promise<string[]> {
  const [result] = await eslint.lintText(source, {
    filePath: join(root, path),
    warnIgnored: true,
  });
  if (result === undefined) throw new Error(`no lint result for ${path}`);
  return result.messages.map(({ message }) => message);
}

const element = (className: string) =>
  `export const a = <p className="${className}" />;\n`;

beforeAll(async () => {
  await messages(element("flex"));
});

describe("a raw color fails", () => {
  test.each([
    element("bg-[#c92f60]"),
    element("shadow-[0_2px_8px_rgb(150_50_90/0.12)]"),
    element("bg-[linear-gradient(135deg,rgba(1,2,3,0.3),transparent)]"),
    'export const a = <path fill="#fff" />;\n',
    'export const a = <path stroke="white" />;\n',
    'export const a = <p style={{ color: "red" }} />;\n',
    'export const a = <p style={{ border: "1px solid oklch(0.5 0.1 10)" }} />;\n',
    'export const tone = "#c92f60";\n',
  ])("%s", async (source) => {
    expect(await messages(source)).toEqual([
      expect.stringMatching(/^Raw color .*DESIGN\.md/),
    ]);
  });
});

describe("an arbitrary color, text size, radius or shadow fails", () => {
  test.each([
    element("text-[13px]"),
    element("text-[13px]/5"),
    element("text-(length:--header-gap)"),
    element("sm:hover:rounded-t-[10px]"),
    element("!shadow-[var(--shadow-card)]"),
    element("bg-(--card)"),
    element("border-[var(--border)]"),
    element("[font-size:13px]"),
    element("bg-[red]"),
    element("border-t-[RebeccaPurple]"),
    element("ring-[red]/50"),
    element("fill-[red]"),
    element("from-[red]"),
    "export const a = <p style={{ fontSize: 13 }} />;\n",
    'export const a = <p style={{ borderRadius: "4px" }} />;\n',
  ])("%s", async (source) => {
    expect(await messages(source)).toEqual([
      expect.stringMatching(/^Arbitrary value .*DESIGN\.md/),
    ]);
  });
});

describe("a class whose token app.css does not define fails", () => {
  test.each([
    element("bg-red-500"),
    element("bg-white/80"),
    element("text-7xl"),
    element("rounded"),
    element("rounded-xs"),
    element("shadow-md"),
    element("drop-shadow-md"),
    element("inset-shadow-sm"),
    element("border-t-slate-200"),
    element("from-red-500"),
    element("from-brand"),
    element("hover:via-brand/50"),
    element("[&_svg:not([class*='size-'])]:fill-brand"),
    'export const tones = { flow: "bg-rose text-primary" };\n',
    "export const a = (b: string) => <p className={`${b} text-title`} />;\n",
  ])("%s", async (source) => {
    expect(await messages(source)).toEqual([
      expect.stringMatching(/^No token .*app\.css.*DESIGN\.md/),
    ]);
  });
});

test.each([
  element("bg-card/95 text-3xs text-sm/5 text-muted-foreground rounded-t-4xl"),
  element("rounded-full shadow-floating shadow-none hover:bg-primary-hover"),
  element("bg-transparent fill-current border-dashed border-t-2 outline-2"),
  element("from-primary via-card/50 via-30% to-transparent to-[90%]"),
  element("border-[thin] bg-[center] bg-[url(/a.png)]"),
  element("text-center text-nowrap ring-2 ring-ring outline-offset-2"),
  element("backdrop-blur-[20px] backdrop-saturate-[1.6] w-[52px]"),
  element("border-[1.5px] bg-[length:6px_6px] bg-center"),
  element("bg-[linear-gradient(135deg,var(--primary),transparent)]"),
  'export const a = <path fill="none" stroke="currentColor" />;\n',
  'export const a = <a id="text-field" href="#add">Fill-in, to-do</a>;\n',
  'export const fields = ["text", "bg", "fill", "accent", "decoration"];\n',
  'export const a = <p style={{ color: "var(--primary)", width: 40 }} />;\n',
])("a defined token or another arbitrary value passes: %s", async (source) => {
  expect(await messages(source)).toEqual([]);
});

test("code outside the web screens is not checked", async () => {
  expect(
    await messages(element("bg-red-500"), "apps/api/src/index.tsx"),
  ).toEqual([]);
});
