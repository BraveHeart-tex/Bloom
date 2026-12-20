/** One file change a seed makes: replace the only occurrence of `find`, or create a new file. */
type Edit =
  | { file: string; find: string; replace: string }
  | { file: string; create: string };

/** A violation seeded into a clean tree to prove that a `pnpm verify` step catches it. */
export interface Seed {
  name: string;
  /** What the seed changes, for the results table. */
  change: string;
  edits: readonly Edit[];
  /**
   * The first error line the seeded step prints, which is shown as the observed result. A seed
   * without one is a control that must pass.
   */
  fails?: RegExp;
}

/** The seeds of one `pnpm verify` step, named by its exact command, such as `pnpm lint`. */
export interface StepSeeds {
  step: string;
  seeds: readonly Seed[];
}
