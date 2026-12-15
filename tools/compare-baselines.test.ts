import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PNG } from "pngjs";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { compareBaselines, explainParityRows, writeParityReport } from "./compare-baselines.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const png = (width: number, height: number, fill: [number, number, number, number]): Buffer => {
  const image = new PNG({ width, height });
  const [red, green, blue, alpha] = fill;
  for (let index = 0; index < image.data.length; index += 4) {
    image.data[index] = red;
    image.data[index + 1] = green;
    image.data[index + 2] = blue;
    image.data[index + 3] = alpha;
  }
  return PNG.sync.write(image);
};

function fixture(): { root: string; ours: string; theirs: string } {
  const root = mkdtempSync(join(tmpdir(), "baseline-compare-"));
  roots.push(root);
  const ours = join(root, "ours");
  const theirs = join(root, "theirs");
  mkdirSync(ours, { recursive: true });
  mkdirSync(theirs, { recursive: true });
  return { root, ours, theirs };
}

describe("compareBaselines", () => {
  it("classifies identical, differing, missing, and size-mismatched baselines", () => {
    const { ours, theirs } = fixture();
    const black = png(2, 2, [0, 0, 0, 255]);
    const white = png(2, 2, [255, 255, 255, 255]);
    writeFileSync(join(ours, "same.png"), black);
    writeFileSync(join(theirs, "same.png"), black);
    writeFileSync(join(ours, "diff.png"), black);
    writeFileSync(join(theirs, "diff.png"), white);
    writeFileSync(join(ours, "missing.png"), black);
    writeFileSync(join(ours, "size.png"), black);
    writeFileSync(join(theirs, "size.png"), png(3, 2, [0, 0, 0, 255]));

    const { rows, summary } = compareBaselines(ours, theirs);
    expect(rows.map((row) => row.status)).toStrictEqual([
      "differing",
      "no counterpart",
      "identical",
      "size mismatch",
    ]);
    expect(rows[0]?.diffPixels).toBe(4);
    expect(rows[0]?.diffPercent).toBe(100);
    expect(summary).toStrictEqual({
      total: 4,
      identical: 1,
      differing: 1,
      "no counterpart": 1,
      "size mismatch": 1,
    });
  });

  it("writes every baseline row and the summary counts", () => {
    const { root, ours, theirs } = fixture();
    const black = png(1, 1, [0, 0, 0, 255]);
    writeFileSync(join(ours, "same.png"), black);
    writeFileSync(join(theirs, "same.png"), black);
    const report = join(root, "parity.md");
    writeParityReport(ours, theirs, report, []);
    const markdown = readFileSync(report, "utf8");
    expect(markdown).toContain("| identical      | 1     |");
    expect(markdown).toContain(
      "| same.png | identical | 0                | 0.0000%     | —      |",
    );
  });

  it("rejects a non-identical row with no reason", () => {
    const rows = [{ name: "diff.png", status: "differing" as const }];
    const { errors } = explainParityRows(rows, []);
    expect(errors.join("\n")).toContain("diff.png: matched 0 parity reasons");
  });

  it("rejects a non-identical row with multiple reasons", () => {
    const rows = [{ name: "diff.png", status: "differing" as const }];
    const reasons = [
      { match: /diff/, reason: "one" },
      { match: /png/, reason: "two" },
    ];
    const { errors } = explainParityRows(rows, reasons);
    expect(errors.join("\n")).toContain("diff.png: matched 2 parity reasons");
  });

  it("rejects a stale reason that matches no non-identical row", () => {
    const rows = [{ name: "diff.png", status: "differing" as const }];
    const reasons = [
      { match: /diff/, reason: "current" },
      { match: /stale/, reason: "old" },
    ];
    const { rows: explained, errors } = explainParityRows(rows, reasons);
    expect(explained[0]?.reason).toBe("current");
    expect(errors.join("\n")).toContain("stale parity reason");
  });
});
