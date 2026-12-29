/**
 * Shared packed-tarball fixture preparation: build and pack the packages, copy a fixture into a
 * scratch directory with the tarballs as file dependencies, and install exact pins. Used by the
 * consumer runner and the native runtime runner.
 */
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(import.meta.dirname, "..", "..");

export type CommandResult = {
  readonly code: number;
  readonly output: string;
};

export const execute = (cmd: ReadonlyArray<string>, cwd: string): CommandResult => {
  const result = Bun.spawnSync({ cmd: [...cmd], cwd, stdout: "pipe", stderr: "pipe" });
  return {
    code: result.exitCode ?? 1,
    output: `${result.stdout.toString()}${result.stderr.toString()}`,
  };
};

export const tail = (output: string, lines = 80): string =>
  output.trim().split("\n").slice(-lines).join("\n");

export const requireSuccess = (result: CommandResult, label: string): void => {
  if (result.code !== 0) {
    throw new Error(`${label} exited ${result.code}\n${tail(result.output)}`);
  }
};

export const walkFiles = (directory: string): string[] => {
  if (!existsSync(directory)) {
    return [];
  }
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
};

export type PackPaths = { readonly ui: string; readonly tokens: string; readonly emoji: string };

const packageVersion = (packageDirectory: string): string => {
  const manifest = JSON.parse(readFileSync(join(packageDirectory, "package.json"), "utf8")) as {
    version: string;
  };
  return manifest.version;
};

export const buildAndPack = (packDirectory: string): PackPaths => {
  for (const packageDirectory of [
    join(ROOT, "packages", "ui-tokens"),
    join(ROOT, "packages", "ui-emoji"),
    join(ROOT, "packages", "ui"),
  ]) {
    requireSuccess(
      execute(["bunx", "vp", "run", "build"], packageDirectory),
      `build ${packageDirectory}`,
    );
    requireSuccess(
      execute(["bun", "pm", "pack", "--destination", packDirectory], packageDirectory),
      `pack ${packageDirectory}`,
    );
  }
  const uiVersion = packageVersion(join(ROOT, "packages", "ui"));
  const tokensVersion = packageVersion(join(ROOT, "packages", "ui-tokens"));
  const emojiVersion = packageVersion(join(ROOT, "packages", "ui-emoji"));
  return {
    ui: join(packDirectory, `qntx-ui-${uiVersion}.tgz`),
    tokens: join(packDirectory, `qntx-ui-tokens-${tokensVersion}.tgz`),
    emoji: join(packDirectory, `qntx-ui-emoji-${emojiVersion}.tgz`),
  };
};

export const installFixture = (
  fixture: string,
  packPaths: PackPaths,
  temporaryRoot: string,
): string => {
  const source = join(ROOT, "tests", "consumer", fixture);
  const directory = mkdtempSync(join(temporaryRoot, `${fixture}-`));
  cpSync(source, directory, { recursive: true });
  if (fixture === "vite" || fixture === "expo") {
    cpSync(join(ROOT, "tests", "consumer", "theme"), join(temporaryRoot, "theme"), {
      recursive: true,
    });
  }
  const manifestPath = join(directory, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    overrides?: Record<string, string>;
  };
  if (fixture !== "astro") {
    manifest.dependencies = { ...manifest.dependencies, "@qntx/ui": `file:${packPaths.ui}` };
  }
  manifest.dependencies = {
    ...manifest.dependencies,
    "@qntx/ui-tokens": `file:${packPaths.tokens}`,
  };
  if (manifest.dependencies["@qntx/ui-emoji"] !== undefined) {
    manifest.dependencies["@qntx/ui-emoji"] = `file:${packPaths.emoji}`;
  }
  manifest.overrides = {
    ...manifest.overrides,
    "@qntx/ui": `file:${packPaths.ui}`,
    "@qntx/ui-tokens": `file:${packPaths.tokens}`,
    "@qntx/ui-emoji": `file:${packPaths.emoji}`,
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return directory;
};
