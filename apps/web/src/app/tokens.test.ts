import { expect, test } from "vitest";
import css from "./app.css?raw";

const tokens = new Map(
  [...css.matchAll(/--([\w-]+): #([\da-f]{6});/g)].map(([, name, hex]) => [
    name,
    hex,
  ]),
);

function luminance(token: string) {
  const hex = tokens.get(token);
  if (hex === undefined) throw new Error(`app.css has no hex token --${token}`);
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string) {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

const text = 4.5;
const nonText = 3;

test.each([
  ["foreground", "background", text],
  ["foreground", "blush", text],
  ["muted-foreground", "background", text],
  ["muted-foreground", "blush", text],
  ["muted-foreground", "card-muted", text],
  ["muted-foreground", "card", text],
  ["muted-foreground", "muted", text],
  ["primary-foreground", "primary", text],
  ["primary-foreground", "primary-hover", text],
  ["primary-foreground", "primary-pressed", text],
  ["secondary-foreground", "secondary", text],
  ["secondary-foreground", "secondary-pressed", text],
  ["accent-foreground", "accent", text],
  ["accent-foreground", "accent-pressed", text],
  ["accent-foreground", "background", text],
  ["accent-foreground", "blush", text],
  ["butter-foreground", "butter", text],
  ["mint-foreground", "mint", text],
  ["sky-foreground", "sky", text],
  ["lilac-foreground", "lilac", text],
  ["sky-foreground", "card", nonText],
  ["sky-foreground", "background", nonText],
  ["sky-foreground", "accent-pressed", nonText],
  ["intimacy", "card", nonText],
  ["intimacy", "background", nonText],
  ["intimacy", "accent-pressed", nonText],
  ["destructive", "background", text],
  ["destructive", "blush", text],
  ["destructive", "card", nonText],
  ["butter-foreground", "card", nonText],
  ["destructive", "accent-pressed", text],
  ["destructive-foreground", "destructive", text],
  ["destructive-foreground", "destructive-pressed", text],
  ["past-estimate", "card", text],
  ["notice-foreground", "butter", text],
  ["inverse-accent", "foreground", text],
  ["google-foreground", "google", text],
  ["google-foreground", "google-pressed", text],
  ["google-border", "google", nonText],
  ["google-border", "background", nonText],
  ["ring", "card", nonText],
  ["ring", "background", nonText],
  ["ring", "accent", nonText],
  ["primary", "accent", nonText],
  ["muted-foreground", "card", nonText],
  ["switch-off", "card", nonText],
])("--%s on --%s has at least %d:1 contrast", (front, behind, minimum) => {
  expect(contrast(front, behind)).toBeGreaterThanOrEqual(minimum);
});
