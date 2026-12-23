import { createHash, randomUUID } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import {
  PINS,
  buildEmojiJson,
  bundledNativeSource,
  checkGenerated,
  fe0fCodePoints,
  fetchTree,
  knownDataSource,
  metadataMap,
  qualifiedSource,
  resolveSources,
  writeResolveFiles,
} from "./gen-emoji.ts";

type CompactRow = {
  readonly hexcode: string;
  readonly label: string;
  readonly unicode: string;
  readonly group: number;
  readonly order: number;
  readonly tags?: ReadonlyArray<string>;
};

const enRows: ReadonlyArray<CompactRow> = [
  {
    hexcode: "1F600",
    label: "grinning face",
    unicode: "😀",
    tags: ["face", "grin"],
    group: 0,
    order: 1,
  },
  { hexcode: "1F601", label: "beaming face", unicode: "😁", tags: ["smile"], group: 0, order: 2 },
];
const zhRows: ReadonlyArray<CompactRow> = [
  { hexcode: "1F600", label: "笑", unicode: "😀", group: 0, order: 1, tags: ["笑", "grin"] },
];
const localeInput = [
  { tag: "en", compact: enRows },
  { tag: "zh-Hans", compact: zhRows },
] as const;

function emojiFixture(mismatch = false) {
  const bytes = Buffer.from("webp-bytes");
  const sha = createHash("sha256").update(bytes).digest("hex");
  return {
    bytes,
    sha,
    emoji: {
      "1f600": {
        b160: { sha256: sha, bytes: bytes.length },
        s160: mismatch
          ? { sha256: "a".repeat(64), bytes: 10 }
          : { sha256: sha, bytes: bytes.length },
        a160: { sha256: "b".repeat(64), bytes: 20, frames: 2, durationMs: 84 },
      },
    },
  };
}

function fixture(withViolation = ""): string {
  const root = mkdtempSync(join(tmpdir(), "emoji-check-"));
  const pkg = join(root, "packages/ui-emoji");
  mkdirSync(join(pkg, "assets/160"), { recursive: true });
  mkdirSync(join(pkg, "data"), { recursive: true });
  mkdirSync(join(pkg, "src"), { recursive: true });
  const { bytes, sha, emoji } = emojiFixture(withViolation === "mismatch");
  writeFileSync(join(pkg, "assets/160", `${sha}.webp`), bytes);
  writeFileSync(
    join(pkg, "data/manifest.json"),
    JSON.stringify({ version: 1, sources: { ...PINS }, emoji }),
  );
  writeFileSync(
    join(pkg, "src/bundled-native.gen.ts"),
    bundledNativeSource(["1f600"], () => sha),
  );
  writeResolveFiles(pkg, emoji);
  writeFileSync(join(pkg, "src/known.gen.ts"), knownDataSource(emoji));
  writeFileSync(join(pkg, "src/qualified.gen.ts"), qualifiedSource());
  writeFileSync(join(pkg, "data/emoji.json"), `${JSON.stringify(buildEmojiJson(), null, 2)}\n`);
  if (withViolation === "orphan") {
    writeFileSync(join(pkg, "assets/160", "orphan.webp"), bytes);
  } else if (withViolation === "pin") {
    writeFileSync(
      join(pkg, "data/manifest.json"),
      JSON.stringify({ version: 1, sources: { ...PINS, "fluentui-emoji": "deadbeef" }, emoji }),
    );
  }
  return root;
}

describe("buildEmojiJson", () => {
  it("takes the locale list as input and keys labels and keywords by locale", () => {
    const data = buildEmojiJson(localeInput);
    const grinning = data.find((entry) => entry.key === "1f600");
    expect(grinning?.labels).toStrictEqual({ en: "grinning face", "zh-Hans": "笑" });
    expect(grinning?.keywords).toStrictEqual({
      en: ["face", "grin"],
      "zh-Hans": ["笑", "grin"],
    });
  });

  it("canonicalizes zero-padded hexcode words in catalog keys", () => {
    const data = buildEmojiJson([
      {
        tag: "en",
        compact: [
          {
            hexcode: "0031-FE0F-20E3",
            label: "keycap: 1",
            unicode: "1️⃣",
            group: 8,
            order: 3,
          },
        ],
      },
    ]);
    expect(data[0]?.key).toBe("31-20e3");
  });

  it("falls back to the English label when a locale has no label", () => {
    const data = buildEmojiJson(localeInput);
    const beaming = data.find((entry) => entry.key === "1f601");
    expect(beaming?.labels).toStrictEqual({ en: "beaming face", "zh-Hans": "beaming face" });
    expect(beaming?.keywords["zh-Hans"]).toStrictEqual([]);
  });
});

describe("emoji source pipeline failures", () => {
  it("rejects corrupt metadata instead of dropping its directory", async () => {
    const sha = `test-${randomUUID()}`;
    const relative = "assets/corrupt/metadata.json";
    const repoRoot = new URL("../", import.meta.url).pathname;
    const cacheRoot = join(repoRoot, ".cache/emoji-src/fluentui-emoji", sha);
    mkdirSync(join(cacheRoot, "assets/corrupt"), { recursive: true });
    writeFileSync(join(cacheRoot, relative), "{");
    try {
      await expect(metadataMap("fluentui-emoji", sha, [relative])).rejects.toThrow(relative);
    } finally {
      rmSync(cacheRoot, { recursive: true, force: true });
    }
  });

  it("rejects a truncated upstream tree response", async () => {
    const sha = `test-${randomUUID()}`;
    const bin = mkdtempSync(join(tmpdir(), "emoji-gh-"));
    const script = join(bin, "gh");
    writeFileSync(script, "#!/bin/sh\nprintf '%s\\n' '{\"truncated\":true,\"tree\":[]}'\n");
    chmodSync(script, 0o755);
    const repoRoot = new URL("../", import.meta.url).pathname;
    const cache = join(repoRoot, ".cache/emoji-src/_trees", `fluentui-emoji-${sha}.json`);
    const path = process.env["PATH"] ?? "";
    process.env["PATH"] = `${bin}:${path}`;
    try {
      await expect(fetchTree("fluentui-emoji", sha)).rejects.toThrow("truncated");
    } finally {
      process.env["PATH"] = path;
      rmSync(bin, { recursive: true, force: true });
      rmSync(cache, { force: true });
    }
  });
});

describe("fe0fCodePoints", () => {
  it("collects the heart and the keycap bases, not modifiers or joiners", () => {
    const set = new Set(fe0fCodePoints());
    expect(set.has(0x2764)).toBe(true);
    expect(set.has(0x33)).toBe(true);
    expect(set.has(0x1f3fd)).toBe(false);
    expect(set.has(0x200d)).toBe(false);
    expect(set.has(0x20e3)).toBe(false);
  });
});

describe("bundledNativeSource", () => {
  it("emits sorted imports and a stable map", () => {
    const src = bundledNativeSource(["2764", "1f600"], (key) => (key === "2764" ? "aa" : "bb"));
    expect(src).toContain('import a0 from "../assets/160/aa.webp";');
    expect(src).toContain('"2764": a0,');
    expect(src).toContain('"1f600": a1,');
  });
});

describe("resolveSources", () => {
  it("packs flags, hashes, byte sizes and durations into 32 shards plus their indexes", () => {
    const { emoji } = emojiFixture();
    const files = new Map(resolveSources(emoji));
    expect(files.get("src/shards/00.gen.ts")).toContain('export const SEQUENCES = "1f600";');
    expect(files.get("src/shards/00.gen.ts")).toContain('export const FLAGS = "3";');
    expect(files.get("src/shards/00.gen.ts")).toMatch(/export const STILLS = "[A-Za-z0-9_-]{43}";/);
    expect(files.get("src/shards/00.gen.ts")).toContain('export const STILL_BYTES = "10";');
    expect(files.get("src/shards/00.gen.ts")).toMatch(
      /export const ANIMATIONS = "[A-Za-z0-9_-]{43}";/,
    );
    expect(files.get("src/shards/00.gen.ts")).toContain('export const ANIMATION_BYTES = "20";');
    expect(files.get("src/shards/00.gen.ts")).toContain('export const DURATIONS = "84";');
    for (let index = 0; index < 32; index += 1) {
      expect(files.has(`src/shards/${index.toString().padStart(2, "0")}.gen.ts`)).toBe(true);
    }
    expect(files.get("src/shard-starts.gen.ts")).toContain('export const SHARD_STARTS = "1f600');
    expect(files.get("src/shard-loaders.gen.ts")).toContain(
      'async () => import("./shards/00.gen"),',
    );
    expect(files.get("src/shards-native.gen.ts")).toContain(
      'import * as shard00 from "./shards/00.gen";',
    );
  });
});

describe("checkGenerated", () => {
  it("passes on a consistent fixture", () => {
    expect(checkGenerated(fixture())).toStrictEqual([]);
  });

  it("flags a bundled still whose hash or size differs from the resolved still", () => {
    expect(
      checkGenerated(fixture("mismatch")).some((violation) => violation.includes("b160/s160")),
    ).toBe(true);
  });

  it("flags an orphaned bundled asset", () => {
    expect(
      checkGenerated(fixture("orphan")).some((violation) => violation.includes("orphaned")),
    ).toBe(true);
  });

  it("flags a wrong upstream pin", () => {
    expect(
      checkGenerated(fixture("pin")).some((violation) => violation.includes("fluentui-emoji")),
    ).toBe(true);
  });

  it("flags a modified known.gen.ts as stale", () => {
    const root = fixture();
    writeFileSync(
      join(root, "packages/ui-emoji/src/known.gen.ts"),
      `${knownDataSource({})}// tampered\n`,
    );
    expect(checkGenerated(root).some((violation) => violation.includes("known.gen.ts"))).toBe(true);
  });

  it("flags a modified shard file as stale", () => {
    const root = fixture();
    writeFileSync(
      join(root, "packages/ui-emoji/src/shards/00.gen.ts"),
      `${resolveSources(emojiFixture().emoji)[0]![1]}// tampered\n`,
    );
    expect(checkGenerated(root).some((violation) => violation.includes("shards/00.gen.ts"))).toBe(
      true,
    );
  });

  it("flags a missing shard file and an orphan the template does not produce", () => {
    const root = fixture();
    rmSync(join(root, "packages/ui-emoji/src/shards/31.gen.ts"));
    expect(
      checkGenerated(root).some((violation) => violation.includes("shards/31.gen.ts is missing")),
    ).toBe(true);
    const orphan = fixture();
    writeFileSync(join(orphan, "packages/ui-emoji/src/shards/99.gen.ts"), "// orphan\n");
    expect(
      checkGenerated(orphan).some((violation) => violation.includes("orphaned shard file")),
    ).toBe(true);
  });

  it("flags a modified qualified.gen.ts as stale", () => {
    const root = fixture();
    writeFileSync(
      join(root, "packages/ui-emoji/src/qualified.gen.ts"),
      `${qualifiedSource()}// tampered\n`,
    );
    expect(checkGenerated(root).some((violation) => violation.includes("qualified.gen.ts"))).toBe(
      true,
    );
  });
});
