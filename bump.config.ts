import { defineConfig } from "bumpp";

export default defineConfig({
  files: [
    "packages/ui-tokens/package.json",
    "packages/ui-emoji/package.json",
    "packages/ui/package.json",
  ],
  execute: "bun tools/sync-versions.ts",
  all: true,
  commit: "chore(release): v{version}",
  pr: true,
  push: true,
});
