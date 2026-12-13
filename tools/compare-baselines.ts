/**
 * `bun tools/compare-baselines.ts [social-baseline-dir]` — compare every committed qntx/ui gallery
 * baseline with the same-named social baseline using pixelmatch and write tests/visual/parity.md.
 * The report is audit evidence only: it never tunes images or masks differences away.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const REPO_ROOT = join(import.meta.dirname, "..");
const QNTX_DIR = join(REPO_ROOT, "tests", "visual", "__screenshots__", "gallery.spec.ts");
const REPORT = join(REPO_ROOT, "tests", "visual", "parity.md");
const DEFAULT_SOCIAL_DIR =
  "/var/folders/km/gvbs16_x5lxg0s0z92ydkkg40000gn/T/tmp.ZC9g1uKKqN/social/apps/web/e2e/visual/__screenshots__/gallery.spec.ts";

export type BaselineStatus = "identical" | "differing" | "no counterpart" | "size mismatch";

export type BaselineRow = {
  name: string;
  status: BaselineStatus;
  diffPixels?: number | undefined;
  diffPercent?: number | undefined;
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
      threshold: 0.1,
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
    ["Baseline", "Result", "Differing pixels", "Differing %"],
    rows.map((row) => [row.name, row.status, numberCell(row), percentCell(row)]),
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
social baselines using pixelmatch 8 (threshold 0.1). Percentages are differing pixels divided by
all pixels in the same-sized image.

${counts}

${body}
`;
}

export function writeParityReport(
  qntxDir: string,
  socialDir: string,
  reportPath: string,
): { rows: BaselineRow[]; summary: BaselineSummary } {
  const result = compareBaselines(qntxDir, socialDir);
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, parityMarkdown(result.rows, result.summary));
  return result;
}

export function main(argv: string[]): number {
  const socialDir = argv[2] ?? process.env["SOCIAL_GALLERY_BASELINES"] ?? DEFAULT_SOCIAL_DIR;
  if (!existsSync(socialDir)) {
    console.error(`social baseline directory does not exist: ${socialDir}`);
    return 1;
  }
  if (!existsSync(QNTX_DIR)) {
    console.error(`qntx baseline directory does not exist: ${QNTX_DIR}`);
    return 1;
  }
  const { summary } = writeParityReport(QNTX_DIR, socialDir, REPORT);
  console.log(
    `baseline parity: ${summary.identical} identical, ${summary.differing} differing, ` +
      `${summary["no counterpart"]} no counterpart, ${summary["size mismatch"]} size mismatch ` +
      `(${summary.total} total) — wrote ${REPORT}`,
  );
  return 0;
}

if (import.meta.main) {
  process.exit(main(process.argv));
}
