/**
 * Generated-output drift gate: runs each generator's `--check` mode for ui-tokens values, ui icons,
 * gallery specimen indexes and the emoji data package. A failure means regenerate the named output
 * and commit the drift.
 */

export type GeneratorCheck = {
  readonly name: string;
  readonly cwd: string;
  readonly command: ReadonlyArray<string>;
};

export const GENERATOR_CHECKS: ReadonlyArray<GeneratorCheck> = [
  {
    name: "ui-tokens",
    cwd: "packages/ui-tokens",
    command: ["bun", "scripts/gen.ts", "--check"],
  },
  {
    name: "ui-icons",
    cwd: "packages/ui",
    command: ["bun", "scripts/gen-icons.ts", "--check"],
  },
  {
    name: "gallery",
    cwd: ".",
    command: ["bun", "tools/gen-gallery.ts", "--check"],
  },
  {
    name: "ui-emoji",
    cwd: ".",
    command: ["bun", "tools/gen-emoji.ts", "--check"],
  },
];

export function checkGenerated(root: string): string[] {
  const errors: string[] = [];
  for (const check of GENERATOR_CHECKS) {
    const result = Bun.spawnSync({
      cmd: [...check.command],
      cwd: `${root}/${check.cwd}`,
      stdout: "pipe",
      stderr: "pipe",
    });
    if (result.exitCode !== 0) {
      errors.push(
        `${check.name}: ${check.command.join(" ")} failed\n${result.stdout.toString()}${result.stderr.toString()}`,
      );
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkGenerated(`${import.meta.dirname}/..`);
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("generated files are up to date");
}
