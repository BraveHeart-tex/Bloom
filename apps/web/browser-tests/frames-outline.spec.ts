import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, test } from "@playwright/test";
import { outlineFrames } from "./frames-outline.ts";

async function outline(
  browser: Browser,
  frames: Record<string, string>,
  css = "",
) {
  const dir = test.info().outputPath("frames");
  mkdirSync(dir, { recursive: true });
  for (const [stem, markup] of Object.entries(frames))
    writeFileSync(
      join(dir, `${stem}.dc.html`),
      `<!doctype html><html lang="en"><head><title>Synthetic</title></head>
<body><x-dc><helmet><style>${css}</style></helmet>
${markup}
</x-dc><script type="text/x-dc">class Component {}</script></body></html>`,
    );
  const { status, stdout, stderr } = await outlineFrames([dir], () =>
    Promise.resolve(browser),
  );
  expect({ status, stderr }).toEqual({ status: 0, stderr: "" });
  return stdout?.split("\n") ?? [];
}

const icon = (path: string) =>
  `<svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true"><path d="${path}"/></svg>`;

test("a frame prints its rules and every element's tag, name, copy, class and style", async ({
  browser,
}) => {
  const lines = await outline(
    browser,
    {
      "A-Today": `<section aria-labelledby="t" class="sheet wide" style="display:flex; gap:4px"><h1 id="t">First
 day</h1><p>December <b>2026</b></p><button type="button" aria-label="Close" disabled>${icon("M0 0h9")}</button>
<label for="d">Day</label><input id="d" value="19"><img alt="Bloom" src="/_blob/a"></section>`,
    },
    `.sheet{padding:3px}\n/* note */\n@media (min-width:1px){.wide{margin:2px}}`,
  );

  expect(lines).toEqual([
    "## A-Today",
    "style .sheet{padding:3px}",
    "style @media (min-width:1px){.wide{margin:2px}}",
    'section class="sheet wide" {display:flex; gap:4px} name: "First day"',
    ' h1 id="t" "First day"',
    " p",
    '  text "December"',
    '  b "2026"',
    ' button type="button" disabled name: "Close"',
    expect.stringMatching(/^ {2}svg 24x20 aria-hidden="true" #[\da-f]{6}$/),
    ' label for="d" "Day"',
    ' input id="d" value="19" name: "Day"',
    ' img src="/_blob/a" name: "Bloom"',
  ]);
});

const box = "width:44px;height:44px;";
const tokenCases = {
  "a value several tokens share": [
    "color:#A11E4C",
    "color:#A11E4C (primary-hover secondary-foreground accent-foreground ring)",
  ],
  "a token at reduced opacity": [
    "background:rgba(201,47,96,.34)",
    "background:rgba(201,47,96,.34) (primary 34%)",
  ],
  "colors inside a gradient": [
    "background:linear-gradient(#C92F60 0 2px,transparent 2px)",
    "background:linear-gradient(#C92F60 (primary) 0 2px,transparent 2px)",
  ],
  "a color without a token": ["color:#123456", "color:#123456"],
  "a radius with a token": [
    `${box}border-radius:10px`,
    `${box}border-radius:10px (radius-sm)`,
  ],
  "a token radius that fully rounds its box": [
    `${box}border-radius:22px`,
    `${box}border-radius:22px (full)`,
  ],
  "corners with their own radii": [
    `${box}border-radius:16px 7px 0 0`,
    `${box}border-radius:16px (radius-md) 7px 0 0`,
  ],
  "opposite corners that share a radius": [
    "width:100px;height:100px;border-radius:10px 22px",
    "width:100px;height:100px;border-radius:10px (radius-sm) 22px (radius-xl)",
  ],
  "a shadow with a token": [
    "box-shadow:0 2px 8px rgba(150,50,90,.12)",
    "box-shadow:0 2px 8px rgba(150,50,90,.12) (shadow-control)",
  ],
  "a shadow without a token": [
    "box-shadow:0 3px 8px rgba(150,50,90,.12)",
    "box-shadow:0 3px 8px rgba(150,50,90,.12)",
  ],
} as const;

test("a color, radius or shadow is followed by the tokens it equals", async ({
  browser,
}) => {
  const cases = Object.entries(tokenCases);
  const lines = await outline(
    browser,
    {
      "A-Today": `${cases.map(([name, [style]]) => `<p title="${name}" style="${style}"></p>`).join("")}<i class="dot"></i><div style="${box}"></div>`,
    },
    `.dot{display:block;${box}border-radius:22px;color:#C92F60}\n.gone{border-radius:22px}\ndiv{border-radius:16px}`,
  );

  expect(lines.slice(1)).toEqual([
    `style .dot{display:block;${box}border-radius:22px (full);color:#C92F60 (primary)}`,
    "style .gone{border-radius:22px (radius-xl)}",
    "style div{border-radius:16px (radius-md)}",
    ...cases.map(([name, [, printed]]) => `p {${printed}} name: "${name}"`),
    'i class="dot"',
    `div {${box}}`,
  ]);
});

test("equal neighbours print once with every name and copy", async ({
  browser,
}) => {
  const day = (day: number, style = "color:red") =>
    `<button aria-label="December ${String(day)}" style="${style}"><span>${String(day)}</span></button>`;
  const lines = await outline(browser, {
    "A-Today": `<div>${day(1)}${day(2)}${day(3, "color:blue")}${day(4)}</div><ul><li><b>a</b><b>b</b></li><li><b>c</b><b>d</b></li></ul>`,
  });

  expect(lines.slice(1)).toEqual([
    "div",
    ' button x2 {color:red} name: "December 1" "December 2"',
    '  span "1" "2"',
    ' button {color:blue} name: "December 3"',
    '  span "3"',
    ' button {color:red} name: "December 4"',
    '  span "4"',
    "ul",
    " li x2",
    '  b x2 "a" "b" "c" "d"',
  ]);
});

test("a variant prints only its changes to the first frame of its group", async ({
  browser,
}) => {
  const screen = (path: string, title: string, note = "", foot = "<hr>") =>
    `<main style="display:flex;flex-direction:column;gap:18px;padding:10px 24px">${icon(path)}<h1>${title}</h1>${note}<p style="font-size:16px;font-weight:600;line-height:1.45">Nothing is saved yet</p></main>${foot}`;
  const lines = await outline(browser, {
    "B-Record-1-default": screen("M0 0h9", "First day"),
    "B-Record-1-default-safari": screen("M0 0h9", "First day"),
    "B-Record-2-future": screen("M0 0h8", "First day"),
    "B-Record-10-late": screen("M0 0h9", "Last day", "<i>Late</i>", ""),
    "C-Settings-expired": screen("M0 0h9", "Settings"),
    "C-Settings-expired-safari": screen("M0 0h9", "Settings", "<i>Bar</i>"),
    "C-Settings-offline": screen("M0 0h9", "Settings"),
  });

  const main =
    "main {display:flex;flex-direction:column;gap:18px;padding:10px 24px}";
  const note =
    ' p {font-size:16px;font-weight:600;line-height:1.45} "Nothing is saved yet"';
  const svg = lines[2]?.slice(2) ?? "";
  const changedSvg = lines[9] ?? "";
  expect(svg).toMatch(/^ svg 24x20 /);
  expect(changedSvg).toMatch(/^ svg 24x20 /);
  expect(changedSvg).not.toBe(svg);
  expect(lines).toEqual([
    "## B-Record-1-default",
    `1 ${main}`,
    `2 ${svg}`,
    '3  h1 "First day"',
    `4 ${note}`,
    "5 hr",
    "## B-Record-1-default-safari: same as B-Record-1-default",
    "## B-Record-2-future: changes to B-Record-1-default",
    "instead of line 2:",
    changedSvg,
    "## B-Record-10-late: changes to B-Record-1-default",
    "instead of line 3:",
    ' h1 "Last day"',
    ' i "Late"',
    "without line 5",
    "## C-Settings-expired",
    `1 ${main}`,
    `2 ${svg}`,
    '3  h1 "Settings"',
    `4 ${note}`,
    "5 hr",
    "## C-Settings-expired-safari: changes to C-Settings-expired",
    "after line 3:",
    ' i "Bar"',
    "## C-Settings-offline",
    main,
    svg,
    ' h1 "Settings"',
    note,
    "hr",
  ]);
});

test("embedded font bytes do not obscure the screen outline", async ({
  browser,
}) => {
  const lines = await outline(
    browser,
    { "A-Settings": "<h1>Settings</h1>" },
    `@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${"A".repeat(16000)})}`,
  );
  expect(lines.join("\n")).not.toContain("A".repeat(100));
  expect(lines).toContain('h1 "Settings"');
});
