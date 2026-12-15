/**
 * `bun scripts/gen.ts` writes the committed outputs under `generated/` from the core tokens:
 * `values.ts` (the runtime module), `tailwind.css` and `uniwind.css`. `--check` compares instead of
 * writing and fails on drift.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { core } from "../src/core";
import { emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";

const OUT = join(import.meta.dirname, "..", "generated");

export const OUTPUTS: ReadonlyArray<readonly [string, () => string]> = [
  ["values.ts", () => emitModule(core)],
  ["tailwind.css", () => emitTailwindCss(core)],
  ["uniwind.css", () => emitUniwindCss(core)],
];

if (import.meta.main) {
  const check = process.argv.includes("--check");
  const stale: string[] = [];
  for (const [name, emit] of OUTPUTS) {
    const path = join(OUT, name);
    const next = emit();
    if (check) {
      if (!existsSync(path) || readFileSync(path, "utf8") !== next) {
        stale.push(name);
      }
    } else {
      writeFileSync(path, next);
      console.log(`wrote generated/${name}`);
    }
  }
  if (stale.length > 0) {
    console.error(`stale generated/${stale.join(", generated/")} — run bun scripts/gen.ts`);
    process.exitCode = 1;
  }
}
