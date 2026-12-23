/** Compute all styles, values and private UI metadata before writing or checking drift. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { core } from "../src/core";
import { emitMetadata, emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";

const OUT = join(import.meta.dirname, "..");

export const OUTPUTS: ReadonlyArray<readonly [string, () => string]> = [
  ["../ui/src/generated/tokens.gen.ts", () => emitMetadata(core)],
  ["generated/values.ts", () => emitModule(core)],
  ["generated/tailwind.css", () => emitTailwindCss(core)],
  ["generated/uniwind.css", () => emitUniwindCss(core)],
];

if (import.meta.main) {
  const check = process.argv.includes("--check");
  const stale: string[] = [];
  for (const [name, next] of OUTPUTS.map(([file, emit]) => [file, emit()] as const)) {
    const path = join(OUT, name);
    if (check) {
      if (!existsSync(path) || readFileSync(path, "utf8") !== next) {
        stale.push(name);
      }
    } else {
      writeFileSync(path, next);
      console.log(`wrote ${name}`);
    }
  }
  if (stale.length > 0) {
    console.error(`stale ${stale.join(", ")} — run bun scripts/gen.ts`);
    process.exitCode = 1;
  }
}
