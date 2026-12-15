/**
 * Secret scan with a pinned gitleaks binary and the repository's `.gitleaks.toml`.
 *
 * - `bun tools/check-secrets.ts`: the working tree, tracked and untracked but not ignored
 *   (`g:secrets`)
 * - `bun tools/check-secrets.ts --staged`: the staged changes (vite-plus pre-commit hook)
 * - `bun tools/check-secrets.ts --history <range>`: commits in that git range (the report lands in
 *   `.cache/gitleaks/history.json`)
 *
 * The binary is the upstream release archive for this platform, verified against its pinned SHA-256
 * and unpacked once into `.cache/bin/gitleaks-<version>/`. The tree scan runs `gitleaks dir` on a
 * hard-link mirror of exactly the files git would see, so build output, `node_modules` and other
 * ignored paths never enter it while a new, not yet staged file does.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, linkSync, lstatSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const GITLEAKS_VERSION = "8.30.1";

/** SHA-256 of `gitleaks_<version>_<asset>.tar.gz` from the release's checksums.txt. */
const ARCHIVE_SHA256: Readonly<Record<string, string>> = {
  darwin_arm64: "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
  darwin_x64: "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
  linux_arm64: "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
  linux_x64: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
};

export type ScanMode = "tree" | "staged" | "history";

/** The release asset suffix for a Node `process.platform`/`process.arch` pair. */
export function gitleaksAsset(platform: string, arch: string): string {
  const os = platform === "darwin" || platform === "linux" ? platform : undefined;
  const cpu = arch === "arm64" ? "arm64" : arch === "x64" ? "x64" : undefined;
  const asset = os === undefined || cpu === undefined ? undefined : `${os}_${cpu}`;
  if (asset === undefined || ARCHIVE_SHA256[asset] === undefined) {
    throw new Error(`gitleaks ${GITLEAKS_VERSION} has no pinned archive for ${platform}/${arch}`);
  }
  return asset;
}

/** Downloads, verifies and unpacks the pinned binary once; returns its path. */
export async function ensureGitleaks(root: string): Promise<string> {
  const dir = join(root, ".cache", "bin", `gitleaks-${GITLEAKS_VERSION}`);
  const bin = join(dir, "gitleaks");
  if (existsSync(bin)) {
    return bin;
  }
  const asset = gitleaksAsset(process.platform, process.arch);
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_${asset}.tar.gz`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`gitleaks download failed: ${response.status} ${url}`);
  }
  const archive = new Uint8Array(await response.arrayBuffer());
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== ARCHIVE_SHA256[asset]) {
    throw new Error(`gitleaks archive checksum mismatch for ${asset}: ${digest}`);
  }
  mkdirSync(dir, { recursive: true });
  const tarball = join(dir, "gitleaks.tar.gz");
  writeFileSync(tarball, archive);
  const untar = spawnSync("tar", ["-xzf", tarball, "-C", dir, "gitleaks"], { encoding: "utf8" });
  rmSync(tarball);
  if (untar.status !== 0 || !existsSync(bin)) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`gitleaks unpack failed: ${untar.stderr}`);
  }
  return bin;
}

/** Repo-relative paths git would commit from the working tree: tracked plus untracked, unignored. */
function workingTreeFiles(root: string): string[] {
  const result = spawnSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate"],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr}`);
  }
  return result.stdout.split("\0").filter((path) => path !== "");
}

/**
 * Hard-links every working-tree file of `root` into `dest` under its repo-relative path. Deleted
 * files and symlinks are skipped: gitleaks never follows symlinks, and their targets are scanned
 * where they live.
 */
export function mirrorWorkingTree(root: string, dest: string): number {
  let count = 0;
  for (const path of workingTreeFiles(root)) {
    const source = join(root, path);
    if (!existsSync(source) || lstatSync(source).isSymbolicLink()) {
      continue;
    }
    const target = join(dest, path);
    mkdirSync(dirname(target), { recursive: true });
    linkSync(source, target);
    count += 1;
  }
  return count;
}

const COMMON_ARGS = ["--no-banner", "--redact", "--log-level", "warn"];

/** Runs one scan of `root` with its `.gitleaks.toml`; returns the gitleaks exit code. */
export async function scanSecrets(
  root: string,
  mode: ScanMode,
  opts: { quiet?: boolean; historyRange?: string } = {},
): Promise<number> {
  const bin = await ensureGitleaks(root);
  const config = join(root, ".gitleaks.toml");
  const stdio = opts.quiet === true ? "pipe" : "inherit";
  if (mode === "tree") {
    const mirror = join(root, ".cache", "gitleaks", `tree-${process.pid}`);
    rmSync(mirror, { recursive: true, force: true });
    mkdirSync(mirror, { recursive: true });
    try {
      mirrorWorkingTree(root, mirror);
      // `dir .` from inside the mirror keeps reported paths repo-relative, the spelling the
      // allowlist `paths` anchors on.
      return (
        spawnSync(bin, ["dir", ".", "--config", config, ...COMMON_ARGS], { cwd: mirror, stdio })
          .status ?? 1
      );
    } finally {
      rmSync(mirror, { recursive: true, force: true });
    }
  }
  if (mode === "history" && opts.historyRange === undefined) {
    throw new Error("history scan requires a git range");
  }
  const args =
    mode === "staged"
      ? ["git", "--pre-commit", "--staged", "."]
      : [
          "git",
          `--log-opts=${opts.historyRange ?? ""}`,
          "--report-format",
          "json",
          "--report-path",
          join(root, ".cache", "gitleaks", "history.json"),
          ".",
        ];
  mkdirSync(join(root, ".cache", "gitleaks"), { recursive: true });
  return (
    spawnSync(bin, [...args, "--config", config, ...COMMON_ARGS], { cwd: root, stdio }).status ?? 1
  );
}

if (import.meta.main) {
  const flag = process.argv.at(2);
  const historyRange = flag === "--history" ? process.argv.at(3) : undefined;
  const mode: ScanMode | undefined =
    flag === undefined
      ? "tree"
      : flag === "--staged"
        ? "staged"
        : flag === "--history" && historyRange !== undefined
          ? "history"
          : undefined;
  if (mode === undefined || process.argv.length > (mode === "history" ? 4 : 3)) {
    console.error("usage: bun tools/check-secrets.ts [--staged|--history <range>]");
    process.exit(2);
  }
  const options = historyRange === undefined ? {} : { historyRange };
  const code = await scanSecrets(join(import.meta.dirname, ".."), mode, options);
  if (code === 0) {
    console.log(`secret scan (${mode}) passed`);
  }
  process.exit(code);
}
