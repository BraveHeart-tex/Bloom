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
  ruleFilter: ({ ruleId }) => ruleId === "bloom/motion-values",
});

async function messages(
  source: string,
  path = "apps/web/src/app/today.tsx",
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
const moving = (transition: string) =>
  `export const a = <m.p transition={${transition}} />;\n`;

beforeAll(async () => {
  await messages(element("flex"));
});

describe("motion written in a class fails", () => {
  test.each([
    element("duration-140"),
    element("active:duration-90"),
    element("delay-75"),
    element("duration-[250ms]"),
    element("duration-[calc(var(--drawer-swipe-strength,1)*400ms)]"),
    element("ease-in-out"),
    element("ease-linear"),
    element("ease-[cubic-bezier(0.32,0.72,0,1)]"),
    element("ease-[ease-in]"),
    element("[transition:scale_300ms_var(--ease-bounce)]"),
    element("animate-spin"),
    element("animate-[pulse_.5s_infinite]"),
    "export const a = `duration-${String(time)}`;\n",
  ])("%s", async (source) => {
    expect(await messages(source)).toEqual([
      expect.stringMatching(/motion-values\.ts.*DESIGN\.md/),
    ]);
  });
});

describe("motion written in code fails", () => {
  test.each([
    moving("{ duration: 0.3 }"),
    moving("{ visualDuration: isSlow ? time : 1.3 }"),
    moving("{ ...springs.small, bounce: 0.2 }"),
    moving("{ stiffness: 300 }"),
    moving("{ ease: [0.2, 0.8, 0.2, 1] }"),
    moving('{ ease: "easeOut" }'),
    moving('{ type: "spring" }'),
    moving("{ duration: time * 2 }"),
    "const time = 0.3;\nexport const a = { duration: time };\n",
    "export const a = element.animate(frames, 300);\n",
    "export const a = element.animate(frames, { duration: 300 });\n",
    'export const a = <p style={{ transition: "opacity var(--time) ease" }} />;\n',
    'export const a = <p style={{ transitionDuration: "0.3s" }} />;\n',
    'element.style.transition = "opacity 300ms";\n',
    'import { cubicBezier } from "motion";\nexport const a = cubicBezier;\n',
    'import { spring } from "motion/react";\nexport const a = spring;\n',
  ])("%s", async (source) => {
    expect(await messages(source, "apps/web/src/app/slide.tsx")).toEqual([
      expect.stringMatching(/motion-values\.ts.*DESIGN\.md/),
    ]);
  });
});

describe("the shared values and everything else pass", () => {
  test.each([
    element("duration-small ease-small"),
    element("data-ending-style:duration-fade-out ease-control"),
    element("data-swiping:duration-0 motion-reduce:transition-none"),
    element(
      "duration-[calc(var(--drawer-swipe-strength,1)*var(--transition-duration-small))]",
    ),
    element("ease-(--ease-small) transition-transform animate-none"),
    moving("springs.small"),
    moving("{ opacity: springs.small, y: { duration: 0 } }"),
    "export const a = { duration: periodDuration(period), type: 'text' };\n",
    "export const a = <p>Average of 5 days, at ease</p>;\n",
    'import { motion } from "motion/react";\nexport const a = motion;\n',
  ])("%s", async (source) => {
    expect(await messages(source)).toEqual([]);
  });
});

describe("the rule covers", () => {
  const source = "export const a = { visualDuration: 0.3 };\n";

  test.each(["apps/web/src/app/slide.ts", "apps/web/src/ui/toast.tsx"])(
    "%s",
    async (path) => {
      expect(await messages(source, path)).toHaveLength(1);
    },
  );

  test.each([
    "apps/web/src/motion/motion-values.ts",
    "apps/web/src/app/slide.test.tsx",
    "apps/web/src/ui/drawer.tsx",
    "apps/web/src/ui/button.tsx",
    "apps/web/src/ui/switch.tsx",
  ])("not %s", async (path) => {
    expect(await messages(source, path)).toEqual([]);
  });
});
