/**
 * `bun tools/compare-baselines.ts [social-baseline-dir]` — compare every committed qntx/ui gallery
 * baseline with the same-named social baseline using pixelmatch and write tests/visual/parity.md.
 * The report is audit evidence only: it never tunes images or masks differences away.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

import { PIXEL_THRESHOLD } from "../tests/visual/threshold.ts";
import { PARITY_REASONS } from "./parity-reasons.ts";
import type { ParityReason } from "./parity-reasons.ts";

const REPO_ROOT = join(import.meta.dirname, "..");
const QNTX_DIR = join(REPO_ROOT, "tests", "visual", "__screenshots__", "gallery.spec.ts");
const REPORT = join(REPO_ROOT, "tests", "visual", "parity.md");
export type BaselineStatus = "identical" | "differing" | "no counterpart" | "size mismatch";

export type BaselineRow = {
  name: string;
  status: BaselineStatus;
  diffPixels?: number | undefined;
  diffPercent?: number | undefined;
  reason?: string | undefined;
};

export type BaselineSummary = Record<BaselineStatus, number> & { total: number };

const listPngs = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((file) => file.endsWith(".png"))
        .toSorted()
    : [];

const readPng = (path: string): PNG => PNG.sync.read(readFileSync(path));

const percent = (pixels: number, width: number, height: number): number =>
  (pixels / (width * height)) * 100;

export function compareBaselines(
  qntxDir: string,
  socialDir: string,
): { rows: BaselineRow[]; summary: BaselineSummary } {
  const rows: BaselineRow[] = [];
  const social = new Set(listPngs(socialDir));
  for (const name of listPngs(qntxDir)) {
    if (!social.has(name)) {
      rows.push({ name, status: "no counterpart" });
      continue;
    }
    const ours = readPng(join(qntxDir, name));
    const theirs = readPng(join(socialDir, name));
    if (ours.width !== theirs.width || ours.height !== theirs.height) {
      rows.push({ name, status: "size mismatch" });
      continue;
    }
    const diffPixels = pixelmatch(ours.data, theirs.data, undefined, ours.width, ours.height, {
      threshold: PIXEL_THRESHOLD,
    });
    rows.push({
      name,
      status: diffPixels === 0 ? "identical" : "differing",
      diffPixels,
      diffPercent: percent(diffPixels, ours.width, ours.height),
    });
  }
  const summary: BaselineSummary = {
    total: rows.length,
    identical: 0,
    differing: 0,
    "no counterpart": 0,
    "size mismatch": 0,
  };
  for (const row of rows) {
    summary[row.status] += 1;
  }
  return { rows, summary };
}

export function explainParityRows(
  rows: ReadonlyArray<BaselineRow>,
  reasons: ReadonlyArray<ParityReason>,
): { rows: BaselineRow[]; errors: string[] } {
  const errors: string[] = [];
  const nonIdentical = rows.filter((row) => row.status !== "identical");
  const explained = rows.map((row) => {
    if (row.status === "identical") {
      return { ...row };
    }
    const matches = reasons.filter((entry) => entry.match.test(row.name));
    if (matches.length !== 1) {
      errors.push(`${row.name}: matched ${matches.length} parity reasons`);
      return { ...row };
    }
    return { ...row, reason: matches[0]?.reason };
  });
  for (const entry of reasons) {
    if (!nonIdentical.some((row) => entry.match.test(row.name))) {
      errors.push(`stale parity reason: ${entry.match}`);
    }
  }
  return { rows: explained, errors };
}

const numberCell = (row: BaselineRow): string =>
  row.diffPixels === undefined ? "—" : String(row.diffPixels);

const percentCell = (row: BaselineRow): string =>
  row.diffPercent === undefined ? "—" : `${row.diffPercent.toFixed(4)}%`;

const markdownTable = (headers: string[], rows: string[][]): string => {
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index]?.length ?? 0)),
  );
  const line = (cells: string[]): string =>
    `| ${cells.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join(" | ")} |`;
  return [
    line(headers),
    `| ${widths.map((width) => "-".repeat(width)).join(" | ")} |`,
    ...rows.map(line),
  ].join("\n");
};

export function parityMarkdown(rows: BaselineRow[], summary: BaselineSummary): string {
  const body = markdownTable(
    ["Baseline", "Result", "Differing pixels", "Differing %", "Reason"],
    rows.map((row) => [row.name, row.status, numberCell(row), percentCell(row), row.reason ?? "—"]),
  );
  const counts = markdownTable(
    ["Result", "Count"],
    [
      ["identical", String(summary.identical)],
      ["differing", String(summary.differing)],
      ["no counterpart", String(summary["no counterpart"])],
      ["size mismatch", String(summary["size mismatch"])],
      ["total", String(summary.total)],
    ],
  );
  return `# Gallery baseline parity

Compared qntx/ui baselines in \`tests/visual/__screenshots__/gallery.spec.ts\` with the same-named
social baselines using pixelmatch 8 (threshold ${PIXEL_THRESHOLD}). Percentages are differing pixels divided by
all pixels in the same-sized image.

${counts}

${body}
`;
}

export function writeParityReport(
  qntxDir: string,
  socialDir: string,
  reportPath: string,
  reasons: ReadonlyArray<ParityReason>,
): { rows: BaselineRow[]; summary: BaselineSummary; errors: string[] } {
  const result = compareBaselines(qntxDir, socialDir);
  const explained = explainParityRows(result.rows, reasons);
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, parityMarkdown(explained.rows, result.summary));
  return { rows: explained.rows, summary: result.summary, errors: explained.errors };
}

export function main(argv: string[]): number {
  const socialDir = argv.at(2);
  if (socialDir === undefined) {
    console.error("usage: bun tools/compare-baselines.ts <social-baseline-dir>");
    return 1;
  }
  if (!existsSync(socialDir)) {
    console.error(`social baseline directory does not exist: ${socialDir}`);
    return 1;
  }
  if (!existsSync(QNTX_DIR)) {
    console.error(`qntx baseline directory does not exist: ${QNTX_DIR}`);
    return 1;
  }
  const { summary, errors } = writeParityReport(QNTX_DIR, socialDir, REPORT, PARITY_REASONS);
  console.log(
    `baseline parity: ${summary.identical} identical, ${summary.differing} differing, ` +
      `${summary["no counterpart"]} no counterpart, ${summary["size mismatch"]} size mismatch ` +
      `(${summary.total} total) — wrote ${REPORT}`,
  );
  for (const error of errors) {
    console.error(error);
  }
  return errors.length === 0 ? 0 : 1;
}

if (import.meta.main) {
  process.exit(main(process.argv));
}
