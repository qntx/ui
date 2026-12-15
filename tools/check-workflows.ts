/**
 * Workflow pinning: every `uses:` in `.github/workflows/*.yml` that references another repository
 * (`owner/repo[/path]@ref`) must pin a full commit SHA, never a mutable tag or branch.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function checkWorkflows(root: string): string[] {
  const directory = join(root, ".github", "workflows");
  const errors: string[] = [];
  let names: string[];
  try {
    names = readdirSync(directory).filter((name) => name.endsWith(".yml"));
  } catch {
    return errors;
  }
  for (const name of names) {
    const text = readFileSync(join(directory, name), "utf8");
    if (
      text.includes("qntx/workflows/.github/workflows/ci-bun.yml@") &&
      !/^\s*scripts:\s*"check"\s*$/m.test(text)
    ) {
      errors.push(`${name}: ci-bun caller must pass exactly scripts: "check"`);
    }
    for (const match of text.matchAll(/uses:\s*(\S+)/g)) {
      const value = match[1]!;
      if (value.startsWith("./") || value.startsWith("$/")) {
        continue;
      }
      if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(value)) {
        errors.push(`${name}: unpinned external workflow or action ${value}`);
      }
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkWorkflows(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("check-workflows: ok");
}
