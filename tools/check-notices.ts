/**
 * Third-party notice coverage: every vendored asset directory and every intentionally bundled
 * package must have a section in THIRD_PARTY_NOTICES.md with the licence and attribution text its
 * terms require.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function checkNotices(root: string): string[] {
  const path = join(root, "THIRD_PARTY_NOTICES.md");
  const errors: string[] = [];
  if (!existsSync(path)) {
    return ["THIRD_PARTY_NOTICES.md is missing"];
  }
  const notices = readFileSync(path, "utf8");
  const requireText = (owner: string, needles: ReadonlyArray<string>): void => {
    for (const needle of needles) {
      if (!notices.includes(needle)) {
        errors.push(`${owner}: missing notice text ${JSON.stringify(needle)}`);
      }
    }
  };
  if (existsSync(join(root, "packages", "ui", "icons"))) {
    requireText("packages/ui/icons", [
      "## Solar Icons 1.2.13",
      "CC BY 4.0",
      "Solar Icons — 480 Design",
      "## Lucide `wallet-cards` from lucide-static 1.65.0",
      "ISC License",
      "Cole Bemis 2013-2022",
      "Lucide Contributors 2022",
    ]);
  }
  if (existsSync(join(root, "packages", "ui", "logos"))) {
    requireText("packages/ui/logos", ["## cryptocurrency-icons", "CC0 1.0"]);
  }
  const packConfig = join(root, "packages", "ui-tokens", "vite.config.ts");
  if (existsSync(packConfig) && readFileSync(packConfig, "utf8").includes('"culori"')) {
    requireText("packages/ui-tokens culori bundle", ["## culori 4.0.2", "MIT License"]);
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkNotices(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("third-party notices cover vendored and bundled material");
}
