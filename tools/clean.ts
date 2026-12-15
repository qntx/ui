/**
 * Removes package build output before the gate: every dist directory directly below `packages`,
 * plus `apps/gallery/dist`. Source, caches and every other directory stay in place so the gate
 * proves the task graph rebuilds the workspace outputs it needs.
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

export function cleanDist(root: string): string[] {
  const removed: string[] = [];
  const packages = join(root, "packages");
  if (existsSync(packages)) {
    for (const entry of readdirSync(packages, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      const dist = join(packages, entry.name, "dist");
      if (existsSync(dist)) {
        rmSync(dist, { recursive: true, force: true });
        removed.push(join("packages", entry.name, "dist"));
      }
    }
  }
  const gallery = join(root, "apps", "gallery", "dist");
  if (existsSync(gallery)) {
    rmSync(gallery, { recursive: true, force: true });
    removed.push(join("apps", "gallery", "dist"));
  }
  return removed;
}

if (import.meta.main) {
  const removed = cleanDist(join(import.meta.dirname, ".."));
  console.log(
    removed.length === 0 ? "clean: no dist output" : `clean: removed ${removed.join(", ")}`,
  );
}
