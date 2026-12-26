import { failed, type Outcome, runCli } from "./lib/cli.ts";

const usage = `Usage: pnpm design:contrast [--text <label> <foreground> <background>] [--large-text <label> <foreground> <background>] [--indicator <label> <foreground> <background>] ...

Pass every new text and indicator pair in one command. Colors are opaque sRGB hex values in
#RGB or #RRGGBB form; each pair is foreground then background. Normal text needs 4.5:1 contrast,
large text and indicators need 3:1. Exits 1 when any pair fails or a color is invalid, and 2 for
command syntax errors.`;

type Kind = "text" | "large text" | "indicator";

interface Pair {
  kind: Kind;
  label: string;
  foreground: string;
  background: string;
  minimum: number;
}

const options = {
  "--text": { kind: "text", minimum: 4.5 },
  "--large-text": { kind: "large text", minimum: 3 },
  "--indicator": { kind: "indicator", minimum: 3 },
} as const;

function parsePairs(args: readonly string[]): Pair[] {
  const pairs: Pair[] = [];
  for (let index = 0; index < args.length;) {
    const option = args[index];
    if (!option || !Object.hasOwn(options, option))
      throw new Error(`Unknown option ${String(option)}.\n\n${usage}`);
    const config = options[option as keyof typeof options];
    const label = args[index + 1];
    const foreground = args[index + 2];
    const background = args[index + 3];
    if (!label || !foreground || !background)
      throw new Error(
        `${option} needs a label, foreground and background.\n\n${usage}`,
      );
    pairs.push({ ...config, label, foreground, background });
    index += 4;
  }
  if (!pairs.length) throw new Error(usage);
  return pairs;
}

function linearize(channel: number) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string) {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color))
    throw new Error(
      `Expected an opaque sRGB color in #RGB or #RRGGBB form; received ${color}.`,
    );
  const hex = color.slice(1);
  const expanded =
    hex.length === 3
      ? `${hex.charAt(0).repeat(2)}${hex.charAt(1).repeat(2)}${hex.charAt(2).repeat(2)}`
      : hex;
  const [red, green, blue] = [0, 2, 4].map((start) =>
    linearize(Number.parseInt(expanded.slice(start, start + 2), 16) / 255),
  );
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function ratio(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  const light = Math.max(first, second);
  const dark = Math.min(first, second);
  return (light + 0.05) / (dark + 0.05);
}

const cell = (value: string) =>
  value.replaceAll("|", "\\|").replace(/\s+/g, " ");

function designContrast(args: string[]): Outcome {
  try {
    const pairs = parsePairs(args);
    let passes = true;
    const rows = [
      "| Pair | Foreground | Background | Contrast | Minimum | Result |",
      "| --- | --- | --- | ---: | ---: | --- |",
    ];
    for (const pair of pairs) {
      const value = ratio(pair.foreground, pair.background);
      const passed = value >= pair.minimum;
      passes &&= passed;
      rows.push(
        `| ${pair.kind}: ${cell(pair.label)} | ${pair.foreground} | ${pair.background} | ${value.toFixed(2)}:1 | ${pair.minimum.toFixed(1)}:1 | ${passed ? "Pass" : "Fail"} |`,
      );
    }
    return { status: passes ? 0 : 1, stdout: rows.join("\n") };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Usage:"))
      return { status: 2, stderr: error.message };
    return failed(error);
  }
}

if (import.meta.main) await runCli(usage, designContrast);
