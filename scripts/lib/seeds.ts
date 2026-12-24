type Edit =
  | { file: string; find: string; replace: string }
  | { file: string; append: string }
  | { file: string; create: string };

export interface Seed {
  name: string;
  change: string;
  edits: readonly Edit[];
  fails?: RegExp;
}

export interface StepSeeds {
  step: string;
  needsBuild?: boolean;
  seeds: readonly Seed[];
}
