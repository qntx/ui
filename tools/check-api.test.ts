import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { entriesFromExports, slugOf } from "./check-api.ts";

function names(report: string): Set<string> {
  return new Set(report.match(/^export (?:\{ \w+ as |\w+ )\w+/gm));
}

const REMOVED_EXPORTS = [
  "AddressText",
  "AddressTextProps",
  "Amount",
  "AmountProps",
  "AmountSize",
  "AssetMark",
  "AssetMarkNetwork",
  "AssetMarkProps",
  "AssetMarkTrust",
  "LogoData",
  "LogoNode",
  "LogoShape",
  "LogoShapeProps",
  "NetworkMark",
  "NetworkMarkProps",
  "NumericKeypad",
  "NumericKeypadKey",
  "NumericKeypadProps",
  "OpenLightning",
  "QrCode",
  "QrCodeProps",
  "assetLogos",
  "defaultStrings",
  "openLightning",
] as const;

const REMOVED_EXPORT_SET = new Set<string>(REMOVED_EXPORTS);

const RETAINED_EXPORTS = [
  "TopBarScreen",
  "TabPager",
  "GlassPillButton",
  "StreamTap",
  "Svg",
  "Rect",
  "Path",
  "Icon",
  "haptics",
  "formatDecimalSeparator",
  "openExternalUrl",
  "UiProvider",
  "useUiStrings",
] as const;

function survivingForbiddenExports(report: string): string[] {
  const found: string[] = [];
  for (const symbol of REMOVED_EXPORTS) {
    const pattern = new RegExp(
      `^export (?:function|const|type|interface|class|enum) ${symbol}\\b|^export \\{[^}]*\\b${symbol}\\b`,
      "m",
    );
    if (pattern.test(report)) {
      found.push(symbol);
    }
  }
  return found;
}

function sectionOf(report: string, name: string): string {
  return (
    report
      .split("\n\n")
      .find((entry) => new RegExp(`^export (?:type|interface) ${name}\\b`, "m").test(entry)) ?? ""
  );
}

it("both host reports expose scroll and gesture inputs", () => {
  const root = join(import.meta.dirname, "..");
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const base = git("merge-base", "HEAD", "origin/main").trim();
  const reports = ["web", "native"].map((host) => {
    const file = `packages/ui/api/index.${host}.api.md`;
    const report = readFileSync(join(root, file), "utf8");
    const current = names(report);
    const previous = names(git("show", `${base}:${file}`));
    const unexpected = [...previous].filter((entry) => {
      if (current.has(entry)) {
        return false;
      }
      const symbol = entry.split(" ").at(-1) ?? "";
      return !REMOVED_EXPORT_SET.has(symbol);
    });
    expect(unexpected).toStrictEqual([]);
    for (const provider of ["ScrollInset", "GestureBoundary"]) {
      expect(report).toContain(`export function ${provider}(`);
    }
    for (const context of ["ScrollDefaultsContext", "ScrollRegistrationContext"]) {
      expect(report).toContain(`export const ${context}: Context<`);
    }
    expect(report).not.toMatch(/from ['"]react-native/);
    const inputs = report
      .split("\n\n")
      .filter((entry) =>
        /^(?:export )?(?:function|const|type) (?:GestureBoundary(?:Props)?|ScrollDefaults(?:Context)?|ScrollInset|ScrollRegistrationContext|PanGesture|NativeGesture)\b/m.test(
          entry,
        ),
      );
    return { current, inputs };
  });
  expect(reports[0]).toStrictEqual(reports[1]);
});

// @spec BOUNDARY-LIST
it("both_root_reports_exclude_wallet_surface", () => {
  const root = join(import.meta.dirname, "..");
  expect(
    survivingForbiddenExports(
      [
        "export function AddressText(input: AddressTextProps): ReactElement;",
        "export const defaultStrings: UiStrings;",
        "export const openLightning: OpenLightning;",
      ].join("\n"),
    ),
  ).toStrictEqual(["AddressText", "defaultStrings", "openLightning"]);

  const web = readFileSync(join(root, "packages/ui/api/index.web.api.md"), "utf8");
  const native = readFileSync(join(root, "packages/ui/api/index.native.api.md"), "utf8");
  expect(web).toBe(native);

  for (const report of [web, native]) {
    expect(survivingForbiddenExports(report)).toStrictEqual([]);
    const uiStrings = sectionOf(report, "UiStrings");
    expect(uiStrings).not.toBe("");
    for (const dropped of ["amountHidden", "decimalPoint", "delete"]) {
      expect(uiStrings).not.toMatch(new RegExp(`\\breadonly ${dropped}:`));
    }
    const uiConfig = sectionOf(report, "UiConfig");
    expect(uiConfig).toContain("readonly strings: UiStrings;");
    expect(uiConfig).not.toContain("Partial<UiStrings>");
    for (const kept of RETAINED_EXPORTS) {
      expect(report).toMatch(new RegExp(`^export (?:function|const) ${kept}\\b`, "m"));
    }
  }

  const pkg = JSON.parse(readFileSync(join(root, "packages/ui/package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  expect(pkg.dependencies?.["uqr"]).toBeUndefined();
  expect(pkg.peerDependencies?.["uqr"]).toBeUndefined();
  expect(pkg.devDependencies?.["uqr"]).toBeUndefined();
});

describe("entriesFromExports", () => {
  it("separates nested browser and react-native type branches", () => {
    const entries = entriesFromExports(
      {
        ".": {
          browser: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
          "react-native": { types: "./dist/native/index.d.ts", default: "./dist/native/index.js" },
          default: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
        },
      },
      process.cwd(),
    );
    expect(entries.map((entry) => entry.slug).toSorted()).toStrictEqual([
      "index.native",
      "index.web",
    ]);
  });

  it("slugs wildcard testing entries", () => {
    expect(slugOf("./testing/*")).toBe("testing-wildcard");
  });
});
