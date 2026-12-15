import { defineConfig } from "bumpp";

export default defineConfig({
  files: ["packages/ui-tokens/package.json", "packages/ui/package.json"],
  commit: "chore(release): v%s",
  tag: "v%s",
});
