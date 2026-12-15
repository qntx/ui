import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// A barrel file's re-export statements are module-init noise, not logic — a zero-hit barrel would
// drag the measured coverage below what the real code earns. Detect them rather than listing paths.
export function reExportBarrels(dir: string, root: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const path = join(d, name);
      if (statSync(path).isDirectory()) {
        walk(path);
        continue;
      }
      if (!/\.tsx?$/.test(name)) {
        continue;
      }
      const stripped = readFileSync(path, "utf8")
        .replaceAll(/\/\*[\s\S]*?\*\//g, "")
        .replaceAll(/\/\/[^\n]*/g, "")
        .replaceAll(/export\s+(?:type\s+)?[\w$*{}\s,]+\s+from\s+["'][^"']*["']\s*;?/g, "")
        .trim();
      if (stripped === "" || stripped === ";") {
        out.push(relative(root, path));
      }
    }
  };
  walk(dir);
  return out;
}
