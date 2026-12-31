import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startHarness, stopHarness } from "./harness-timeline";

const hookLimitMs = 10_000;

const steps = [
  { step: "start", run: startHarness },
  { step: "stop", run: stopHarness },
];

let printed: string[];

beforeEach(() => {
  vi.useFakeTimers();
  printed = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => {
    printed.push(line);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const fakeHarness = <T>(settle: () => Promise<T>) => ({
  listen: async () => {
    await settle();
    return { url: new URL("http://worker.example.com") };
  },
  close: async () => {
    await settle();
  },
  debug: () => {
    console.log("fake timeline");
  },
});

it.each(steps)(
  "fails a $step that never finishes inside the hook limit and prints the timeline",
  async ({ step, run }) => {
    const outcome = vi.fn();
    void run(fakeHarness(() => new Promise<never>(() => undefined))).catch(
      outcome,
    );

    await vi.advanceTimersByTimeAsync(hookLimitMs - 1);

    expect(outcome).toHaveBeenCalledExactlyOnceWith(
      new Error(`Worker harness ${step} did not finish in 9.5 s`),
    );
    expect(printed).toEqual([
      `Worker harness ${step} stalled. Wrangler's timeline:`,
      "fake timeline",
    ]);
  },
);

it.each(steps)("prints nothing for a $step that finishes", async ({ run }) => {
  await run(fakeHarness(() => Promise.resolve()));
  await vi.advanceTimersByTimeAsync(hookLimitMs);

  expect(printed).toEqual([]);
});
