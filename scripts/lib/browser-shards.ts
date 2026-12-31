import { globSync, readFileSync } from "node:fs";

export const specPattern = "**/*.spec.ts";
const specFolder = new URL("../../apps/web/browser-tests/", import.meta.url);
export const timesFile = new URL("browser-times.json", import.meta.url);

export type SpecTimes = Readonly<Record<string, number>>;

export const listSpecs = () => globSync(specPattern, { cwd: specFolder });

export const recordedTimes = () =>
  JSON.parse(readFileSync(timesFile, "utf8")) as SpecTimes;

export function splitSpecs(
  files: readonly string[],
  times: SpecTimes,
  total: number,
) {
  const known = Object.values(times);
  const average =
    known.reduce((sum, time) => sum + time, 0) / Math.max(known.length, 1);
  const timed = files
    .map((file) => ({ file, time: times[file] ?? average }))
    .sort((a, b) => b.time - a.time || (a.file < b.file ? -1 : 1));
  const shards = Array.from({ length: total }, () => ({
    files: [] as string[],
    time: 0,
  }));
  for (const { file, time } of timed) {
    const lightest = shards.reduce((a, b) => (b.time < a.time ? b : a));
    lightest.files.push(file);
    lightest.time += time;
  }
  return shards;
}
