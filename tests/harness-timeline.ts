import type { createTestHarness } from "wrangler";

type Harness = Pick<
  ReturnType<typeof createTestHarness>,
  "listen" | "close" | "debug"
>;

const stallSeconds = 9.5;

async function printTimelineOnStall(
  step: "start" | "stop",
  harness: Harness,
  work: Promise<unknown>,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stall = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      console.log(`Worker harness ${step} stalled. Wrangler's timeline:`);
      harness.debug();
      reject(
        new Error(
          `Worker harness ${step} did not finish in ${stallSeconds.toString()} s`,
        ),
      );
    }, stallSeconds * 1000);
  });
  try {
    await Promise.race([work, stall]);
  } finally {
    clearTimeout(timer);
  }
}

export const startHarness = (harness: Harness) =>
  printTimelineOnStall("start", harness, harness.listen());

export const stopHarness = (harness: Harness) =>
  printTimelineOnStall("stop", harness, harness.close());
