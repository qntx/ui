/**
 * API-surface snapshot: run API Extractor on every `types` leaf in a package exports map, including
 * nested condition objects and `./testing/*`-style wildcards, and compare the report against the
 * committed `api/<slug>.api.md`. For `@qntx/ui` the web and native reports for each platform entry
 * must be identical: the platforms share one public type contract. Re-baseline with `--update`
 * after `vp pack`.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { Extractor, ExtractorConfig, ExtractorLogLevel } from "@microsoft/api-extractor";
import type { IConfigFile } from "@microsoft/api-extractor";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const slugOf = (key: string): string =>
  key === "." ? "index" : key.replace(/^\.\//, "").replaceAll("/", "-").replaceAll("*", "wildcard");

const conditionLabel = (condition: string): string =>
  condition === "react-native" ? "native" : condition === "browser" ? "web" : condition;

type TypesLeaf = {
  readonly types: string;
  readonly labels: ReadonlyArray<string>;
};

function collectTypes(value: unknown, labels: ReadonlyArray<string> = []): TypesLeaf[] {
  if (!isRecord(value)) {
    return [];
  }
  if (typeof value["types"] === "string") {
    return [{ types: value["types"], labels }];
  }
  return Object.entries(value).flatMap(([condition, branch]) => {
    if (condition === "types" || (condition === "default" && !isRecord(branch))) {
      return [];
    }
    return collectTypes(branch, [...labels, conditionLabel(condition)]);
  });
}

type Entry = {
  readonly key: string;
  readonly slug: string;
  readonly typesPath: string;
};

function concreteTypes(dir: string, pattern: string): Array<{ name: string; path: string }> {
  if (!pattern.includes("*")) {
    return [{ name: "", path: resolve(dir, pattern) }];
  }
  const star = pattern.indexOf("*");
  const prefix = pattern.slice(0, star);
  const suffix = pattern.slice(star + 1);
  const base = resolve(dir, prefix);
  if (!existsSync(base)) {
    return [];
  }
  return readdirSync(base)
    .filter((file) => file.endsWith(suffix))
    .toSorted()
    .map((file) => ({
      name: file.slice(0, file.length - suffix.length),
      path: resolve(base, file),
    }));
}

export function entriesFromExports(exportsMap: Record<string, unknown>, dir: string): Entry[] {
  const entries: Entry[] = [];
  for (const [key, value] of Object.entries(exportsMap)) {
    if (key === "./package.json" || !isRecord(value)) {
      continue;
    }
    const leaves = collectTypes(value);
    const byTypes = new Map<string, TypesLeaf>();
    for (const leaf of leaves) {
      const existing = byTypes.get(leaf.types);
      if (
        existing === undefined ||
        (existing.labels.includes("default") && !leaf.labels.includes("default"))
      ) {
        byTypes.set(leaf.types, leaf);
      }
    }
    const multiple = byTypes.size > 1;
    for (const leaf of byTypes.values()) {
      const label = leaf.labels.find((part) => part !== "default");
      const stem =
        multiple || label !== undefined ? `${slugOf(key)}.${label ?? "default"}` : slugOf(key);
      for (const concrete of concreteTypes(dir, leaf.types)) {
        const slug = concrete.name === "" ? stem : stem.replace("wildcard", concrete.name);
        entries.push({ key, slug, typesPath: concrete.path });
      }
    }
  }
  return entries;
}

export type ApiCheckResult = {
  readonly failures: string[];
  readonly entries: number;
  readonly logs: string[];
};

function manifest(dir: string): { name: string; exportsMap: Record<string, unknown> } {
  const raw: unknown = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const pkg = isRecord(raw) ? raw : {};
  return {
    name: typeof pkg["name"] === "string" ? pkg["name"] : dir,
    exportsMap: isRecord(pkg["exports"]) ? pkg["exports"] : {},
  };
}

const configOf = (dir: string, entry: Entry, temp: string): IConfigFile => ({
  projectFolder: dir,
  mainEntryPointFilePath: entry.typesPath,
  apiReport: {
    enabled: true,
    reportFolder: join(dir, "api"),
    reportFileName: `${entry.slug}.api.md`,
    reportTempFolder: temp,
    includeForgottenExports: true,
  },
  docModel: { enabled: false },
  dtsRollup: { enabled: false },
  tsdocMetadata: { enabled: false },
  newlineKind: "lf",
  compiler: {
    overrideTsconfig: {
      compilerOptions: {
        target: "esnext",
        module: "esnext",
        moduleResolution: "bundler",
        strict: true,
        skipLibCheck: true,
      },
    },
  },
  messages: {
    extractorMessageReporting: {
      default: { logLevel: ExtractorLogLevel.None, addToApiReportFile: false },
    },
    tsdocMessageReporting: { default: { logLevel: ExtractorLogLevel.None } },
    compilerMessageReporting: { default: { logLevel: ExtractorLogLevel.None } },
  },
});

function firstDifference(a: string, b: string): string {
  const left = a.split("\n");
  const right = b.split("\n");
  const count = Math.max(left.length, right.length);
  for (let index = 0; index < count; index++) {
    if (left[index] !== right[index]) {
      return `line ${index + 1}: web ${JSON.stringify(left[index] ?? "<eof>")} vs native ${JSON.stringify(right[index] ?? "<eof>")}`;
    }
  }
  return "reports are identical";
}

export function checkApi(dir: string, update = false): ApiCheckResult {
  const { name: pkgName, exportsMap } = manifest(dir);
  const entries = entriesFromExports(exportsMap, dir);
  const reportDir = join(dir, "api");
  if (update) {
    mkdirSync(reportDir, { recursive: true });
  }
  const temp = mkdtempSync(join(tmpdir(), "check-api-"));
  const failures: string[] = [];
  const logs: string[] = [];
  try {
    for (const entry of entries) {
      const config = ExtractorConfig.prepare({
        configObject: configOf(dir, entry, temp),
        configObjectFullPath: undefined,
        packageJsonFullPath: join(dir, "package.json"),
      });
      const errors: string[] = [];
      const result = Extractor.invoke(config, {
        localBuild: update,
        messageCallback: (message) => {
          if (message.logLevel === ExtractorLogLevel.Error) {
            errors.push(message.text);
          }
          message.handled = true;
        },
      });
      if (result.apiReportChanged && !update) {
        failures.push(entry.key);
      } else if (!result.succeeded) {
        throw new Error(
          `check-api ${pkgName} ${entry.key}: api-extractor failed — ${errors[0] ?? "unknown error"}`,
        );
      }
      logs.push(
        `check-api ${pkgName} ${entry.slug}: ${result.apiReportChanged ? "changed" : "ok"}`,
      );
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }

  const expected = new Set(entries.map((entry) => `${entry.slug}.api.md`));
  if (existsSync(reportDir)) {
    for (const file of readdirSync(reportDir)) {
      if (!file.endsWith(".api.md") || expected.has(file)) {
        continue;
      }
      if (update) {
        rmSync(join(reportDir, file));
        logs.push(`check-api ${pkgName}: deleted stale report api/${file}`);
      } else {
        failures.push(`api/${file}`);
      }
    }
  }

  if (pkgName === "@qntx/ui") {
    for (const [key, value] of Object.entries(exportsMap)) {
      if (key !== "." && !(isRecord(value) && ("browser" in value || "react-native" in value))) {
        continue;
      }
      const slug = slugOf(key);
      const webReport = join(reportDir, `${slug}.web.api.md`);
      const nativeReport = join(reportDir, `${slug}.native.api.md`);
      if (!existsSync(webReport) || !existsSync(nativeReport)) {
        failures.push(`${slug}.web/${slug}.native report missing`);
        continue;
      }
      const web = readFileSync(webReport, "utf8");
      const native = readFileSync(nativeReport, "utf8");
      if (web !== native) {
        failures.push(
          `${slug}.web.api.md and ${slug}.native.api.md differ (${firstDifference(web, native)})`,
        );
      }
    }
  }
  return { failures, entries: entries.length, logs };
}

export function main(argv: ReadonlyArray<string>): number {
  const dir = resolve(argv[0] ?? ".");
  const update = argv.includes("--update");
  const { name: pkgName } = manifest(dir);
  const result = checkApi(dir, update);
  for (const log of result.logs) {
    console.log(log);
  }
  if (result.failures.length > 0) {
    console.error(
      `check-api ${pkgName}: API drift at ${result.failures.join(", ")} — run \`vp pack\` then ` +
        `\`bun ../../tools/check-api.ts . --update\` and commit its api/ folder`,
    );
    return 1;
  }
  console.log(
    update
      ? `check-api ${pkgName}: ${result.entries} entry points updated`
      : `check-api ${pkgName}: ${result.entries} entry points match api/`,
  );
  return 0;
}

if (import.meta.main) {
  process.exit(main(process.argv.slice(2)));
}
