/** What a recipe run produced: the exit status and the text for stdout and stderr. */
export interface Outcome {
  status: number;
  stdout?: string;
  stderr?: string;
}

export const failed = (error: unknown): Outcome => ({
  status: 1,
  stderr: error instanceof Error ? error.message : String(error),
});

/** Runs a recipe from the command line: `--help` prints its usage, anything else runs it. */
export async function runCli(
  usage: string,
  run: (args: string[]) => Outcome | Promise<Outcome>,
) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage);
    return;
  }
  const { status, stdout, stderr } = await Promise.resolve()
    .then(() => run(args))
    .catch(failed);
  if (stdout) console.log(stdout);
  if (stderr) console.error(stderr);
  process.exitCode = status;
}
