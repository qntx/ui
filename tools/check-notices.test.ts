import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkNotices } from "./check-notices.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const write = (root: string, path: string, content: string): void => {
  const file = join(root, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, content);
};

const NOTICES = `# Third-party notices

## culori 4.0.2

Bundled colour maths. Source: <https://example.com/culori>. MIT License.

## Icons

The glyphs under \`packages/ui/icons/\` are noticed here. Source: <https://example.com/icons>.
CC BY 4.0. Solar Icons — 480 Design. ISC License. Cole Bemis 2013-2022. Lucide Contributors 2022.

## Logos

The marks under \`packages/ui/logos/\` are noticed here. Source: <https://example.com/logos>.
CC0 1.0.
`;

const LOCK = `{
  "packages": {
    "culori": ["culori@4.0.2", "", {}, "sha512-test"],
    "tailwindcss": ["tailwindcss@4.3.5", "", {}, "sha512-test"]
  }
}
`;

const CONFIG = `export default {
  pack: {
    deps: { alwaysBundle: ["culori"] },
  },
};
`;

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "notices-fixture-"));
  roots.push(root);
  write(root, "bun.lock", LOCK);
  write(root, "THIRD_PARTY_NOTICES.md", NOTICES);
  write(root, "packages/ui-tokens/vite.config.ts", CONFIG);
  write(root, "packages/ui/icons/example.svg", "<svg/>");
  write(
    root,
    "packages/ui/icons/LICENSES.md",
    "| File | Source |\n| --- | --- |\n| `example.svg` | `original` |\n",
  );
  write(root, "packages/ui/logos/example.svg", "<svg/>");
  return root;
}

describe("checkNotices", () => {
  it("accepts bundled package and vendored-directory notices", () => {
    expect(checkNotices(fixture(), JSON.parse)).toStrictEqual([]);
  });

  it("collects alwaysBundle entries when pack is an array", () => {
    const root = fixture();
    write(
      root,
      "packages/ui-tokens/vite.config.ts",
      `export default { pack: [{ deps: { alwaysBundle: ["tailwindcss"] } }] };\n`,
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("## tailwindcss 4.3.5");
  });

  it("rejects an indirect array used for alwaysBundle and onlyBundle", () => {
    const root = fixture();
    write(
      root,
      "packages/ui-tokens/vite.config.ts",
      `const bundled = ["culori", "tailwindcss"];
export default { pack: { deps: { alwaysBundle: bundled, onlyBundle: bundled } } };
`,
    );
    const errors = checkNotices(root, JSON.parse).join("\n");
    expect(errors).toContain("deps.alwaysBundle must be a direct array of string literals");
    expect(errors).toContain("deps.onlyBundle must be a direct array of string literals");
  });

  it("collects direct onlyBundle entries", () => {
    const root = fixture();
    write(
      root,
      "packages/ui-tokens/vite.config.ts",
      `export default { pack: { deps: { onlyBundle: ["tailwindcss"] } } };
`,
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("## tailwindcss 4.3.5");
  });

  it("rejects an SVG with no license-table row", () => {
    const root = fixture();
    write(root, "packages/ui/icons/LICENSES.md", "| File | Source |\n| --- | --- |\n");
    expect(checkNotices(root, JSON.parse).join("\n")).toContain(
      "example.svg must have exactly one table row",
    );
  });

  it("rejects a license-table row for a missing SVG", () => {
    const root = fixture();
    write(
      root,
      "packages/ui/icons/LICENSES.md",
      "| File | Source |\n| --- | --- |\n| `example.svg` | `original` |\n| `missing.svg` | `original` |\n",
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain(
      "row names missing file missing.svg",
    );
  });

  it("x3: rejects a vendor directory with no notice section", () => {
    const root = fixture();
    write(root, "packages/ui/vendor/review-probe.txt", "probe");
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("`packages/ui/vendor/`");
  });

  it("x3b: rejects a bundled package with no notice section", () => {
    const root = fixture();
    write(
      root,
      "packages/ui-tokens/vite.config.ts",
      CONFIG.replace('"culori"', '"culori", "tailwindcss"'),
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("## tailwindcss 4.3.5");
  });

  it("rejects a bundled-package heading with the wrong version", () => {
    const root = fixture();
    write(root, "THIRD_PARTY_NOTICES.md", NOTICES.replace("culori 4.0.2", "culori 4.0.1"));
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("## culori 4.0.2");
  });

  it("rejects a directory named by two sections", () => {
    const root = fixture();
    write(
      root,
      "THIRD_PARTY_NOTICES.md",
      `${NOTICES}\n## Duplicate icons\n\nAlso \`packages/ui/icons/\`.\n`,
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("exactly one section (found 2)");
  });

  it("rejects a missing required attribution string", () => {
    const root = fixture();
    write(
      root,
      "THIRD_PARTY_NOTICES.md",
      NOTICES.replace("Solar Icons — 480 Design", "Solar Icons"),
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain("Solar Icons — 480 Design");
  });

  it("rejects a vendor section without a licence name", () => {
    const root = fixture();
    write(root, "packages/ui/vendor/review-probe.txt", "probe");
    write(
      root,
      "THIRD_PARTY_NOTICES.md",
      `${NOTICES}\n## Probe\n\nVendor \`packages/ui/vendor/\` from <https://example.com/probe>.\n`,
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain(
      "packages/ui/vendor/ section must name a licence",
    );
  });

  it("rejects a fixture medium with no licence-table row", () => {
    const root = fixture();
    write(root, "packages/ui/src/gallery/fixtures/test-tone.m4a", "binary");
    write(
      root,
      "packages/ui/src/gallery/fixtures/LICENSES.md",
      "| File | Contents | Production |\n",
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain(
      "test-tone.m4a must have exactly one table row",
    );
  });

  it("rejects a fixture licence row for a missing medium", () => {
    const root = fixture();
    write(root, "packages/ui/src/gallery/fixtures/test-tone.m4a", "binary");
    write(
      root,
      "packages/ui/src/gallery/fixtures/LICENSES.md",
      "| File | Contents | Production |\n| `test-tone.m4a` | tone | generated |\n| `missing.webm` | video | generated |\n",
    );
    expect(checkNotices(root, JSON.parse).join("\n")).toContain(
      "row names missing file missing.webm",
    );
  });

  it("passes the real tree through the Bun entrypoint", () => {
    const result = spawnSync("bun", ["tools/check-notices.ts"], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
    });
    expect(result.status, `${result.stdout}${result.stderr}`).toBe(0);
  });
});
