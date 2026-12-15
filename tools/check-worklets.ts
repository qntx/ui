import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
/**
 * Worklet parity: run react-native-worklets/plugin over every native-platform source module and
 * over its dist/native counterpart, and require the same number of workletized functions in both.
 */
import { createRequire } from "node:module";
import { join, relative, sep } from "node:path";

const requireFromUi = createRequire(join(import.meta.dirname, "../packages/ui/package.json"));
type TransformSync = (
  input: string,
  options: Record<string, unknown>,
) => { code?: string | null } | null;

const { transformSync } = requireFromUi("@babel/core") as { transformSync: TransformSync };
const workletsPlugin = requireFromUi.resolve("react-native-worklets/plugin");
const expoPreset = requireFromUi.resolve("babel-preset-expo");

const PLATFORM_FILE = /\.(native|ios|android)\.tsx?$/;

function* walkFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      yield* walkFiles(path);
    } else if (
      PLATFORM_FILE.test(entry) &&
      !entry.includes(".test.") &&
      !entry.includes(".specimen.")
    ) {
      yield path;
    }
  }
}

function workletCount(path: string, source: boolean, platform: string): number {
  const input = readFileSync(path, "utf8");
  const output = transformSync(input, {
    filename: path,
    presets: source ? [[expoPreset, { platform }]] : [],
    plugins: [workletsPlugin],
    configFile: false,
    babelrc: false,
    caller: { name: "metro", platform, supportsReactCompiler: false },
  })?.code;
  if (output === null || output === undefined) {
    throw new Error(`babel returned no output for ${path}`);
  }
  return new Set([...output.matchAll(/__workletHash\s*=\s*(\d+)/g)].map((match) => match[1])).size;
}

export function checkWorklets(root: string): { errors: string[]; counts: string[] } {
  const ui = join(root, "packages", "ui");
  const errors: string[] = [];
  const counts: string[] = [];
  for (const file of walkFiles(join(ui, "src"))) {
    if (file.includes(`${sep}gallery${sep}`)) {
      continue;
    }
    const rel = relative(join(ui, "src"), file).split(sep).join("/");
    const distRel = rel.replace(/\.tsx?$/, ".js");
    const dist = join(ui, "dist", "native", distRel);
    if (!existsSync(dist)) {
      errors.push(`${rel}: missing dist/native/${distRel}`);
      continue;
    }
    const platform = file.includes(".android.") ? "android" : "ios";
    const sourceCount = workletCount(file, true, platform);
    const distCount = workletCount(dist, false, platform);
    counts.push(`${rel}: source ${String(sourceCount)}, dist ${String(distCount)}`);
    if (sourceCount !== distCount) {
      errors.push(
        `${rel}: source worklets ${String(sourceCount)} != dist worklets ${String(distCount)}`,
      );
    }
  }
  return { errors, counts };
}

if (import.meta.main) {
  const { errors, counts } = checkWorklets(join(import.meta.dirname, ".."));
  const totals = { source: 0, dist: 0 };
  for (const line of counts) {
    const match = /source (\d+), dist (\d+)/.exec(line);
    totals.source += Number(match?.[1] ?? 0);
    totals.dist += Number(match?.[2] ?? 0);
  }
  console.log(
    `worklet parity: ${String(counts.length)} native modules checked, ${String(totals.source)} source worklets, ${String(totals.dist)} dist worklets`,
  );
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
}
