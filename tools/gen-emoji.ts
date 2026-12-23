/**
 * Emoji asset pipeline: pin microsoft/fluentui-emoji + fluentui-emoji-animated, download their
 * PNGs, encode 160px WebP stills and animated WebP into the asset cache, and emit
 * `packages/ui-emoji/data/emoji.json`, `data/manifest.json`, `assets/160/*.webp`,
 * `src/bundled-native.gen.ts` (Metro asset ids) and the resolve shards under `src/shards/` (packed
 * content hashes). `--check` verifies all of it offline — no tools, no network.
 *
 * Usage: `bun tools/gen-emoji.ts [--check]`
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

import enCompact from "emojibase-data/en/compact.json" with { type: "json" };
import enData from "emojibase-data/en/data.json" with { type: "json" };
import zhCompact from "emojibase-data/zh/compact.json" with { type: "json" };

import { normalizeSequence, skinToneOf } from "../packages/ui-emoji/src/sequence";

export const PINS = {
  "fluentui-emoji": "1ffb34c752ecf5d402f04cfb4b392c77f57c54bc",
  "fluentui-emoji-animated": "daa0365c09795789ed2bc6e8b228c97736cb6669",
  "emojibase-data": "18.0.0",
} as const;

const TONE_DIR: Readonly<Record<string, string>> = {
  "1f3fb": "Light",
  "1f3fc": "Medium-Light",
  "1f3fd": "Medium",
  "1f3fe": "Medium-Dark",
  "1f3ff": "Dark",
};
const TONE_OF_DIR = new Map(Object.entries(TONE_DIR).map(([tone, dir]) => [dir, tone]));

const ROOT = new URL("../", import.meta.url).pathname;
const PKG = join(ROOT, "packages/ui-emoji");
const SRC_CACHE = join(ROOT, ".cache/emoji-src");
const ART_OUT = join(ROOT, ".cache/emoji-art");
const ASSETS_160 = join(PKG, "assets/160");
const CONCURRENCY = 8;
const FRAME_MS = 42;
const BUNDLE_CAP = 5 * 1024 * 1024;
const ENCODE_CACHE = join(SRC_CACHE, "_encodes.json");
const encodeCache: Record<
  string,
  { sha256: string; bytes: number; frames?: number; durationMs?: number }
> = existsSync(ENCODE_CACHE)
  ? (JSON.parse(readFileSync(ENCODE_CACHE, "utf8")) as Record<string, never>)
  : {};
let encodeCacheDirty = false;

type EmojiEntry = {
  readonly key: string;
  readonly glyph: string;
  readonly group: number;
  readonly order: number;
  readonly version: number;
  readonly labels: Readonly<Record<string, string>>;
  readonly keywords: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly skins?: Readonly<Record<string, string>>;
};

type CompactEntry = {
  hexcode: string;
  label: string;
  unicode: string;
  group: number;
  order: number;
  tags?: ReadonlyArray<string>;
  skins?: ReadonlyArray<{ hexcode: string }>;
};

/** One locale the catalog generator emits: its output tag and the emojibase compact rows. */
export type EmojiLocaleInput = {
  readonly tag: string;
  readonly compact: ReadonlyArray<CompactEntry>;
};

/** The shipped catalog locales. The first row is the ordering and English fallback corpus. */
export const EMOJI_LOCALES: ReadonlyArray<EmojiLocaleInput> = [
  { tag: "en", compact: enCompact as CompactEntry[] },
  { tag: "zh-Hans", compact: zhCompact as CompactEntry[] },
];

/** `hexcode` is hyphen-joined hex including FE0F — catalog keys strip it and use unpadded hex. */
function normalizeHex(hexcode: string): string {
  return hexcode
    .toLowerCase()
    .split("-")
    .filter((h) => h !== "fe0f")
    .map((h) => Number.parseInt(h, 16).toString(16))
    .join("-");
}

/**
 * Build `data/emoji.json` — sorted by `order`, one row per base emoji with tone→key skins. The
 * locale list is input; English must come first because it orders the catalog and is the label
 * fallback for a missing localized row.
 */
export function buildEmojiJson(
  locales: ReadonlyArray<EmojiLocaleInput> = EMOJI_LOCALES,
): ReadonlyArray<EmojiEntry> {
  const [base] = locales;
  if (base?.tag !== "en") {
    throw new Error("emoji locales must start with en");
  }
  const localized = new Map(
    locales.map((locale) => [
      locale.tag,
      new Map(locale.compact.map((entry) => [normalizeHex(entry.hexcode), entry])),
    ]),
  );
  const versionOf = new Map(
    (enData as Array<{ hexcode: string; version: number }>).map((entry) => [
      normalizeHex(entry.hexcode),
      entry.version,
    ]),
  );
  const out: EmojiEntry[] = [];
  for (const entry of base.compact) {
    const key = normalizeHex(entry.hexcode);
    const skins: Record<string, string> = {};
    for (const skin of entry.skins ?? []) {
      const skinKey = normalizeHex(skin.hexcode);
      // Single-tone variants only — multi-tone ZWJ combos (they contain 200d) have no
      // Fluent art and resolve to system instead.
      if (!skinKey.includes("200d") && skinKey.startsWith(`${key}-`)) {
        skins[skinKey.slice(key.length + 1)] = skinKey;
      }
    }
    const labels: Record<string, string> = {};
    const keywords: Record<string, ReadonlyArray<string>> = {};
    for (const locale of locales) {
      const localizedEntry = localized.get(locale.tag)?.get(key);
      labels[locale.tag] = localizedEntry?.label ?? entry.label;
      keywords[locale.tag] = localizedEntry?.tags ?? [];
    }
    out.push({
      key,
      glyph: entry.unicode,
      group: entry.group,
      order: entry.order,
      version: versionOf.get(key) ?? 0,
      labels,
      keywords,
      ...(Object.keys(skins).length === 0 ? {} : { skins }),
    });
  }
  return out.toSorted((a, b) => a.order - b.order);
}

function jsonStable(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Every code point a fully-qualified glyph carries FE0F after — derived by scanning the emojibase
 * `unicode` strings for code points followed by U+FE0F. Matches the emoji-test.txt fully-qualified
 * set exactly.
 */
export function fe0fCodePoints(): ReadonlyArray<number> {
  const set = new Set<number>();
  const visit = (node: unknown): void => {
    if (typeof node === "string") {
      // oxlint-disable-next-line no-misused-spread -- code-point iteration is intentional here.
      const cps = [...node].map((ch) => ch.codePointAt(0) ?? 0);
      for (const [i, cp] of cps.entries()) {
        if (cps[i + 1] === 0xfe0f) {
          set.add(cp);
        }
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const value of Object.values(node)) {
        visit(value);
      }
    }
  };
  visit([enCompact, enData, zhCompact]);
  return [...set].toSorted((a, b) => a - b);
}

export function qualifiedSource(): string {
  return `// Generated by tools/gen-emoji.ts — do not edit. Regenerate with \`bun tools/gen-emoji.ts\`.

// Inclusive code point ranges, ascending, as space-separated hex tokens: each token is the gap from
// the previous range's last code point (0 before the first range) to this range's first, plus
// \`+<hex length - 1>\` when the range spans more than one code point.

// Code points that carry U+FE0F in fully-qualified emoji sequences (unicode.org emoji-test.txt).
export const FE0F_CODEPOINTS = "${encodeRanges(mergeRanges(fe0fCodePoints()))}";
`;
}

function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

type ProcessResult = {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
};

async function capture(
  cmd: string,
  args: string[],
  stdout: "pipe" | "ignore",
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      stdio: ["ignore", stdout, "pipe"],
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    proc.stdout?.on("data", (chunk: Buffer) => {
      out.push(chunk);
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      err.push(chunk);
    });
    proc.on("error", reject);
    proc.on("close", (code) => {
      resolve({
        code: code ?? 1,
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
      });
    });
  });
}

async function run(cmd: string, args: string[]): Promise<void> {
  const result = await capture(cmd, args, "ignore");
  if (result.code !== 0) {
    throw new Error(`${cmd} exited ${result.code}: ${result.stderr.slice(0, 400)}`);
  }
}

function which(cmd: string): boolean {
  return spawnSync("which", [cmd]).status === 0;
}

async function pool<T>(items: ReadonlyArray<T>, size: number, job: (item: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: size }, async () => {
    while (i < items.length) {
      const item = items[i]!;
      i += 1;
      await job(item);
    }
  });
  await Promise.all(workers);
}

export async function fetchTree(repo: string, sha: string): Promise<string[]> {
  const cache = join(SRC_CACHE, "_trees", `${repo}-${sha}.json`);
  if (existsSync(cache)) {
    return JSON.parse(readFileSync(cache, "utf8")) as string[];
  }
  const result = await capture(
    "gh",
    ["api", `/repos/microsoft/${repo}/git/trees/${sha}?recursive=1`],
    "pipe",
  );
  if (result.code !== 0) {
    throw new Error(`gh api failed for ${repo}: ${result.stderr}`);
  }
  let response: { tree?: Array<{ path?: unknown }>; truncated?: boolean };
  try {
    response = JSON.parse(result.stdout) as {
      tree?: Array<{ path?: unknown }>;
      truncated?: boolean;
    };
  } catch (error) {
    throw new Error(`invalid tree response for ${repo}`, { cause: error });
  }
  if (response.truncated === true) {
    throw new Error(`truncated tree response for ${repo}`);
  }
  if (
    !Array.isArray(response.tree) ||
    response.tree.some((node) => typeof node?.path !== "string")
  ) {
    throw new Error(`invalid tree response for ${repo}`);
  }
  const tree = response.tree.map((node) => node.path as string);
  mkdirSync(dirname(cache), { recursive: true });
  writeFileSync(cache, JSON.stringify(tree));
  return tree;
}

async function download(repo: string, sha: string, path: string): Promise<string> {
  const out = join(SRC_CACHE, repo, sha, path);
  if (existsSync(out)) {
    return out;
  }
  const host =
    repo === "fluentui-emoji-animated"
      ? "media.githubusercontent.com/media"
      : "raw.githubusercontent.com";
  const url = `https://${host}/microsoft/${repo}/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`;
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(url);
    if (res.ok) {
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, Buffer.from(await res.arrayBuffer()));
      return out;
    }
    if (attempt >= 3) {
      throw new Error(`download failed ${res.status} ${url}`);
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 500 * 2 ** attempt);
    });
  }
}

/** Parse the tree into dir → { tones: Map<toneModifier, filePath> } per asset kind. */
function dirsOf(files: ReadonlyArray<string>, suffix: string): Map<string, Map<string, string>> {
  const dirs = new Map<string, Map<string, string>>();
  for (const path of files) {
    if (!path.startsWith("assets/") || !path.endsWith(suffix)) {
      continue;
    }
    const parts = path.split("/");
    // assets/<name>/3D/x.png | assets/<name>/<Tone>/3D/x.png | assets/<name>/animated/x.png
    const dir = parts[1]!;
    const tone = parts.length === 5 ? (TONE_OF_DIR.get(parts[2] ?? "") ?? "") : "";
    const sub = dirs.get(dir) ?? new Map<string, string>();
    if (!sub.has(tone)) {
      sub.set(tone, path);
      dirs.set(dir, sub);
    }
  }
  return dirs;
}

export async function metadataMap(
  repo: string,
  sha: string,
  files: ReadonlyArray<string>,
): Promise<Map<string, string>> {
  // dir → normalized key, from each dir's metadata.json `unicode` field.
  const metas = files.filter((p) => p.startsWith("assets/") && p.endsWith("/metadata.json"));
  const map = new Map<string, string>();
  await pool(metas, CONCURRENCY, async (path) => {
    try {
      const local = await download(repo, sha, path);
      const meta = JSON.parse(readFileSync(local, "utf8")) as {
        unicode?: string;
        glyph?: string;
      };
      // `unicode` is space-separated hex words ("0023 fe0f 20e3"); `glyph` is the emoji itself.
      const key = glyphOrUnicodeKey(meta);
      if (key !== undefined) {
        map.set(path.split("/")[1]!, key);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`metadata ${path}: ${detail}`, { cause: error });
    }
  });
  return map;
}

/** The dir's emoji key from metadata: `glyph` is preferred; `unicode` is space-separated hex. */
function glyphOrUnicodeKey(meta: { glyph?: string; unicode?: string }): string | undefined {
  if (meta.glyph !== undefined) {
    return normalizeSequence(meta.glyph);
  }
  if (meta.unicode !== undefined) {
    return normalizeHex(meta.unicode.trim().split(/\s+/).join("-"));
  }
  return undefined;
}

async function encodeStill(
  input: string,
  size: number,
  outDir: string,
): Promise<{ sha256: string; bytes: number; out: string }> {
  const cacheKey = `s${size}:${sha256(input)}`;
  const cached = encodeCache[cacheKey];
  if (cached !== undefined) {
    const out = join(outDir, `${cached.sha256}.webp`);
    if (existsSync(out)) {
      return { sha256: cached.sha256, bytes: cached.bytes, out };
    }
  }
  const tmp = join(
    outDir,
    `.tmp-${createHash("sha256")
      .update(input + size)
      .digest("hex")}.webp`,
  );
  await mkdir(outDir, { recursive: true });
  await run("cwebp", [
    "-q",
    "80",
    "-alpha_q",
    "100",
    "-resize",
    `${size}`,
    `${size}`,
    input,
    "-o",
    tmp,
  ]);
  const digest = sha256(tmp);
  const out = join(outDir, `${digest}.webp`);
  if (!existsSync(out)) {
    writeFileSync(out, readFileSync(tmp));
  }
  rmSync(tmp, { force: true });
  const bytes = readFileSync(out).length;
  encodeCache[cacheKey] = { sha256: digest, bytes };
  encodeCacheDirty = true;
  return { sha256: digest, bytes, out };
}

async function encodeAnimated(
  input: string,
  workDir: string,
): Promise<{ sha256: string; bytes: number; frames: number; durationMs: number; out: string }> {
  const cacheKey = `a160:${sha256(input)}`;
  const cached = encodeCache[cacheKey];
  if (
    cached !== undefined &&
    cached.frames !== undefined &&
    cached.durationMs !== undefined &&
    existsSync(join(ART_OUT, `${cached.sha256}.webp`))
  ) {
    return {
      sha256: cached.sha256,
      bytes: cached.bytes,
      frames: cached.frames,
      durationMs: cached.durationMs,
      out: join(ART_OUT, `${cached.sha256}.webp`),
    };
  }
  const framesDir = join(workDir, "frames");
  rmSync(framesDir, { recursive: true, force: true });
  await mkdir(framesDir, { recursive: true });
  await run("ffmpeg", [
    "-y",
    "-i",
    input,
    "-vf",
    "fps=24,scale=160:160:flags=lanczos",
    join(framesDir, "%04d.png"),
  ]);
  const frames = readdirSync(framesDir)
    .filter((f) => f.endsWith(".png"))
    .toSorted();
  if (frames.length === 0) {
    throw new Error(`ffmpeg produced no frames for ${input}`);
  }
  const tmp = join(workDir, "out.webp");
  await run("img2webp", [
    "-loop",
    "1",
    "-lossy",
    "-q",
    "75",
    "-d",
    `${FRAME_MS}`,
    ...frames.map((f) => join(framesDir, f)),
    "-o",
    tmp,
  ]);
  const digest = sha256(tmp);
  const out = join(ART_OUT, `${digest}.webp`);
  if (!existsSync(out)) {
    writeFileSync(out, readFileSync(tmp));
  }
  const bytes = readFileSync(out).length;
  encodeCache[cacheKey] = {
    sha256: digest,
    bytes,
    frames: frames.length,
    durationMs: frames.length * FRAME_MS,
  };
  encodeCacheDirty = true;
  return {
    sha256: digest,
    bytes,
    frames: frames.length,
    durationMs: frames.length * FRAME_MS,
    out,
  };
}

type ManifestEmoji = Record<
  string,
  {
    b160?: { sha256: string; bytes: number };
    s160?: { sha256: string; bytes: number };
    a160?: { sha256: string; bytes: number; frames: number; durationMs: number };
  }
>;

export function bundledNativeSource(
  keys: ReadonlyArray<string>,
  hashOf: (key: string) => string,
): string {
  const indexOf = new Map<string, number>();
  const imports: string[] = [];
  for (const key of keys) {
    const sha = hashOf(key);
    if (!indexOf.has(sha)) {
      indexOf.set(sha, imports.length);
      imports.push(`import a${imports.length} from "../assets/160/${sha}.webp";`);
    }
  }
  const entries = keys.map((key) => `  "${key}": a${indexOf.get(hashOf(key))!},`).join("\n");
  return `// Generated by tools/gen-emoji.ts — do not edit. Regenerate with \`bun tools/gen-emoji.ts\`.
/// <reference path="./webp.d.ts" />
${imports.join("\n")}

export const BUNDLED_EMOJI: Readonly<Record<string, number>> = {
${entries}
};
`;
}

function base64UrlOfHex(hex: string): string {
  return Buffer.from(hex, "hex").toString("base64url");
}

export const SHARD_COUNT = 32;

const HEADER =
  "// Generated by tools/gen-emoji.ts — do not edit. Regenerate with `bun tools/gen-emoji.ts`.";

/** Runtime resolution only needs the 160px hashes and animated durations — not the full manifest. */
function shardSource(keys: ReadonlyArray<string>, emoji: ManifestEmoji): string {
  const animated = keys.filter((key) => emoji[key]?.a160 !== undefined);
  const flags = keys
    .map((key) =>
      (
        (emoji[key]?.b160 === undefined ? 0 : 1) + (emoji[key]?.a160 === undefined ? 0 : 2)
      ).toString(),
    )
    .join("");
  const stills = keys.map((key) => base64UrlOfHex(emoji[key]!.s160!.sha256)).join("");
  const animations = animated.map((key) => base64UrlOfHex(emoji[key]!.a160!.sha256)).join("");
  const stillBytes = keys.map((key) => emoji[key]!.s160!.bytes.toString()).join(",");
  const animationBytes = animated.map((key) => emoji[key]!.a160!.bytes.toString()).join(",");
  const durations = animated.map((key) => emoji[key]!.a160!.durationMs.toString()).join(",");
  return `${HEADER}

// This shard's emoji keys, ascending, space-separated.
export const SEQUENCES = "${keys.join(" ")}";

// One digit per key in SEQUENCES order: 1 for a bundled 160px still, plus 2 for a 160px animation.
export const FLAGS = "${flags}";

// Each key's 160px still sha256 in SEQUENCES order, concatenated as unpadded 43-character base64url.
export const STILLS = "${stills}";

// Each key's 160px still byte size in SEQUENCES order, comma-separated decimal.
export const STILL_BYTES = "${stillBytes}";

// Each animated key's 160px animation sha256 in SEQUENCES order, concatenated as unpadded 43-character base64url.
export const ANIMATIONS = "${animations}";

// Each animated key's 160px animation byte size in SEQUENCES order, comma-separated decimal.
export const ANIMATION_BYTES = "${animationBytes}";

// Each animated key's durationMs in SEQUENCES order, comma-separated decimal.
export const DURATIONS = "${durations}";
`;
}

function padShard(index: number): string {
  return index.toString().padStart(2, "0");
}

/**
 * The resolve table as one file set: 32 contiguous key-range shards under `src/shards/`, the shard
 * boundary keys, the web's lazy loaders (literal import paths, so bundlers split every shard into
 * its own chunk) and the native static shard array. Web downloads only the shards holding glyphs
 * actually on screen instead of the whole table.
 */
export function resolveSources(emoji: ManifestEmoji): ReadonlyArray<readonly [string, string]> {
  const keys = Object.keys(emoji).toSorted();
  const size = Math.ceil(keys.length / SHARD_COUNT);
  const slices: Array<ReadonlyArray<string>> = [];
  for (let i = 0; i < SHARD_COUNT; i += 1) {
    slices.push(keys.slice(i * size, (i + 1) * size));
  }
  const out: Array<readonly [string, string]> = [];
  for (const [i, slice] of slices.entries()) {
    out.push([`src/shards/${padShard(i)}.gen.ts`, shardSource(slice, emoji)]);
  }
  const starts = slices.map((slice) => slice[0] ?? "").join(" ");
  out.push([
    "src/shard-starts.gen.ts",
    `${HEADER}

// The first key of each shard, space-separated, in shard order.
export const SHARD_STARTS = "${starts}";
`,
  ]);
  const loaders = slices
    .map((_, i) => `  async () => import("./shards/${padShard(i)}.gen"),`)
    .join("\n");
  out.push([
    "src/shard-loaders.gen.ts",
    `${HEADER}

export const SHARD_LOADERS = [
${loaders}
] as const;
`,
  ]);
  const imports = slices
    .map((_, i) => `import * as shard${padShard(i)} from "./shards/${padShard(i)}.gen";`)
    .join("\n");
  const names = slices.map((_, i) => `  shard${padShard(i)},`).join("\n");
  out.push([
    "src/shards-native.gen.ts",
    `${HEADER}

${imports}

export const SHARDS = [
${names}
];
`,
  ]);
  return out;
}

/** Write every resolve shard file and delete shard files the template no longer produces. */
export function writeResolveFiles(pkg: string, emoji: ManifestEmoji): void {
  const expected = new Set<string>();
  mkdirSync(join(pkg, "src/shards"), { recursive: true });
  for (const [relative, source] of resolveSources(emoji)) {
    writeFileSync(join(pkg, relative), source);
    if (relative.startsWith("src/shards/")) {
      expected.add(relative.slice("src/shards/".length));
    }
  }
  const dir = join(pkg, "src/shards");
  if (existsSync(dir)) {
    for (const file of readdirSync(dir)) {
      if (!expected.has(file)) {
        rmSync(join(dir, file));
      }
    }
  }
}

/** Merge sorted-or-unsorted code points into inclusive ascending ranges of consecutive values. */
function mergeRanges(cps: ReadonlyArray<number>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const cp of [...new Set(cps)].toSorted((a, b) => a - b)) {
    const last = out.at(-1);
    if (last !== undefined && cp === last[1] + 1) {
      last[1] = cp;
    } else {
      out.push([cp, cp]);
    }
  }
  return out;
}

/**
 * Delta-hex encoding of ascending inclusive ranges: each token is the hex gap from the previous
 * range's last code point (0 before the first) to this range's first, plus `+<hex length - 1>` when
 * the range spans more than one code point.
 */
function encodeRanges(ranges: ReadonlyArray<readonly [number, number]>): string {
  let prevLast = 0;
  const tokens: string[] = [];
  for (const [first, last] of ranges) {
    const gap = (first - prevLast).toString(16);
    tokens.push(last > first ? `${gap}+${(last - first).toString(16)}` : gap);
    prevLast = last;
  }
  return tokens.join(" ");
}

/**
 * The synchronous "is this sequence an emoji" tables: the single-code-point keys of the whole key
 * universe (catalog bases and skins plus every manifest key) as merged ranges, and the code points
 * a skin-tone modifier may follow. Tiny enough for the web first load — the UTS #51 grammar in
 * `known.ts` walks them without the resolve table.
 */
export function knownDataSource(emoji: ManifestEmoji): string {
  const keys = new Set<string>(Object.keys(emoji));
  for (const entry of buildEmojiJson()) {
    keys.add(entry.key);
    for (const skin of Object.values(entry.skins ?? {})) {
      keys.add(skin);
    }
  }
  const singles: number[] = [];
  const bases: number[] = [];
  for (const key of keys) {
    const parts = key.split("-").map((h) => Number.parseInt(h, 16));
    if (parts.length === 1) {
      singles.push(parts[0]!);
    }
    for (const [i, cp] of parts.entries()) {
      const next = parts[i + 1];
      if (next !== undefined && next >= 0x1f3fb && next <= 0x1f3ff) {
        bases.push(cp);
      }
    }
  }
  return `// Generated by tools/gen-emoji.ts — do not edit. Regenerate with \`bun tools/gen-emoji.ts\`.

// Inclusive code point ranges, ascending, as space-separated hex tokens: each token is the gap from
// the previous range's last code point (0 before the first range) to this range's first, plus
// \`+<hex length - 1>\` when the range spans more than one code point.

// Every single-code-point emoji key.
export const EMOJI_CHARACTERS = "${encodeRanges(mergeRanges(singles))}";

// Every code point a skin-tone modifier follows in some emoji key.
export const MODIFIER_BASES = "${encodeRanges(mergeRanges(bases))}";
`;
}

// Generated sources are oxfmt-formatted on disk (imports resorted, entries re-wrapped) —
// compare their entry sets, not raw bytes.
function entriesOf(src: string): string[] {
  return [
    ...src.matchAll(/import \w+ from "[^"]+";/g),
    ...src.matchAll(/("[\w-]+"|[\w-]+)\s*:\s*("[^"]*"|\w+|\[[^\]]*\])/g),
  ]
    .map((m) => m[0].replaceAll('"', "").replaceAll(/\s+/g, ""))
    .toSorted();
}

/** Offline `--check`: returns the list of violations (empty = clean). No network, no tools. */
export function checkGenerated(root = ROOT): string[] {
  const pkg = join(root, "packages/ui-emoji");
  const violations: string[] = [];
  const manifest = JSON.parse(readFileSync(join(pkg, "data/manifest.json"), "utf8")) as {
    version: number;
    sources: Record<string, string>;
    emoji: ManifestEmoji;
  };
  for (const [name, sha] of Object.entries(PINS)) {
    const actual = manifest.sources[name];
    if (actual !== sha) {
      violations.push(`manifest.sources.${name} is ${String(actual)}, expected ${sha}`);
    }
  }
  const b160Keys = Object.keys(manifest.emoji)
    .filter((k) => manifest.emoji[k]?.b160 !== undefined)
    .toSorted();
  const wanted = new Set<string>();
  for (const key of b160Keys) {
    const { sha256: sha, bytes } = manifest.emoji[key]!.b160!;
    const still = manifest.emoji[key]!.s160;
    if (still?.sha256 !== sha || still.bytes !== bytes) {
      violations.push(`${key} b160/s160 hash or size mismatch`);
    }
    wanted.add(`${sha}.webp`);
    const file = join(pkg, "assets/160", `${sha}.webp`);
    if (!existsSync(file)) {
      violations.push(`missing bundled asset ${sha}.webp for ${key}`);
      continue;
    }
    const actual = readFileSync(file);
    if (actual.length !== bytes) {
      violations.push(`${sha}.webp size ${actual.length} != manifest ${bytes}`);
    }
    if (createHash("sha256").update(actual).digest("hex") !== sha) {
      violations.push(`${sha}.webp hash mismatch`);
    }
  }
  for (const file of readdirSync(join(pkg, "assets/160")).filter((f) => f.endsWith(".webp"))) {
    if (!wanted.has(file)) {
      violations.push(`orphaned bundled asset ${file}`);
    }
  }
  const hashOf = (key: string) => manifest.emoji[key]!.b160!.sha256;
  for (const [file, expected] of [
    ["src/bundled-native.gen.ts", bundledNativeSource(b160Keys, hashOf)],
  ] as const) {
    if (
      entriesOf(readFileSync(join(pkg, file), "utf8")).join("\n") !== entriesOf(expected).join("\n")
    ) {
      violations.push(`${file} is stale`);
    }
  }
  // The resolve shard files are never reformatted — the bytes on disk must be exactly what the
  // template emits.
  const expectedShards = new Set<string>();
  for (const [relative, source] of resolveSources(manifest.emoji)) {
    const file = join(pkg, relative);
    if (!existsSync(file)) {
      violations.push(`${relative} is missing`);
    } else if (readFileSync(file, "utf8") !== source) {
      violations.push(`${relative} is stale`);
    }
    if (relative.startsWith("src/shards/")) {
      expectedShards.add(relative.slice("src/shards/".length));
    }
  }
  const shardsDir = join(pkg, "src/shards");
  if (existsSync(shardsDir)) {
    for (const file of readdirSync(shardsDir)) {
      if (!expectedShards.has(file)) {
        violations.push(`orphaned shard file src/shards/${file}`);
      }
    }
  }
  // qualified.gen.ts is never reformatted — the bytes on disk must be exactly what the template emits.
  if (readFileSync(join(pkg, "src/qualified.gen.ts"), "utf8") !== qualifiedSource()) {
    violations.push("src/qualified.gen.ts is stale");
  }
  // known.gen.ts is never reformatted — the bytes on disk must be exactly what the template emits.
  if (readFileSync(join(pkg, "src/known.gen.ts"), "utf8") !== knownDataSource(manifest.emoji)) {
    violations.push("src/known.gen.ts is stale");
  }
  // emoji.json is oxfmt-formatted on disk — compare semantically, not byte-for-byte.
  const emojiOnDisk: unknown = JSON.parse(readFileSync(join(pkg, "data/emoji.json"), "utf8"));
  if (JSON.stringify(emojiOnDisk) !== JSON.stringify(buildEmojiJson())) {
    violations.push("data/emoji.json is stale");
  }
  return violations;
}

async function main(): Promise<void> {
  if (process.argv.includes("--check")) {
    const violations = checkGenerated();
    if (violations.length > 0) {
      for (const v of violations) {
        console.error(`✘ ${v}`);
      }
      process.exit(1);
    }
    console.log("emoji generated files are up to date");
    return;
  }

  for (const tool of ["cwebp", "img2webp", "ffmpeg"]) {
    if (!which(tool)) {
      console.error(`missing ${tool} — install with \`brew install webp ffmpeg\``);
      process.exit(1);
    }
  }

  const emojiJson = buildEmojiJson();
  console.log(`${emojiJson.length} catalog entries`);

  const [staticFiles, animatedFiles] = await Promise.all([
    fetchTree("fluentui-emoji", PINS["fluentui-emoji"]),
    fetchTree("fluentui-emoji-animated", PINS["fluentui-emoji-animated"]),
  ]);
  console.log(`trees: ${staticFiles.length} static, ${animatedFiles.length} animated paths`);

  const staticDirs = dirsOf(staticFiles, "_3d.png");
  // animated dirs: only files under an `animated/` folder
  const animDirs = new Map<string, Map<string, string>>();
  for (const path of animatedFiles) {
    if (!path.startsWith("assets/") || !path.endsWith(".png") || !path.includes("/animated/")) {
      continue;
    }
    const parts = path.split("/");
    const dir = parts[1]!;
    const tone = parts.length === 5 ? (TONE_OF_DIR.get(parts[2] ?? "") ?? "") : "";
    const sub = animDirs.get(dir) ?? new Map<string, string>();
    if (!sub.has(tone)) {
      sub.set(tone, path);
      animDirs.set(dir, sub);
    }
  }

  // The animated repo serves its PNGs via LFS but has no usable metadata.json — its dirs are
  // matched to keys by sharing the static repo's dir names instead.
  const staticMeta = await metadataMap("fluentui-emoji", PINS["fluentui-emoji"], staticFiles);
  console.log(`metadata: ${staticMeta.size} static dirs`);

  // dir name → key fallback for the animated repo when metadata is sparse
  const animKeyOf = (dir: string): string | undefined => staticMeta.get(dir);

  // Collect every key+its tone variants the two repos cover.
  type Target = { key: string; tone: string; staticPng?: string; animPng?: string };
  const targets = new Map<string, Target>(); // `${key}` → default-tone; `${key}-<tone>` for tones
  for (const [dir, key] of staticMeta) {
    const tones = staticDirs.get(dir);
    if (tones === undefined) {
      continue;
    }
    for (const [toneDir, path] of tones) {
      const tKey = toneDir === "" ? key : `${key}-${toneDir}`;
      const t = targets.get(tKey) ?? { key: tKey, tone: toneDir };
      targets.set(tKey, { ...t, staticPng: path });
    }
  }
  for (const [dir] of animDirs) {
    const key = animKeyOf(dir);
    if (key === undefined) {
      continue;
    }
    for (const [toneDir, path] of animDirs.get(dir)!) {
      const tKey = toneDir === "" ? key : `${key}-${toneDir}`;
      const t = targets.get(tKey) ?? { key: tKey, tone: toneDir };
      targets.set(tKey, { ...t, animPng: path });
    }
  }
  console.log(`targets: ${targets.size} keys with some art`);

  // Plan + download sources
  const wantedDownloads = new Set<string>();
  for (const [, t] of targets) {
    if (t.staticPng !== undefined) {
      wantedDownloads.add(`fluentui-emoji:${t.staticPng}`);
    }
    if (t.animPng !== undefined) {
      wantedDownloads.add(`fluentui-emoji-animated:${t.animPng}`);
    }
  }
  console.log(`downloading ${wantedDownloads.size} source files…`);
  let done = 0;
  await pool([...wantedDownloads], CONCURRENCY, async (spec) => {
    const [repo, path] = spec.split(":", 2) as [string, string];
    await download(
      repo,
      repo === "fluentui-emoji" ? PINS["fluentui-emoji"] : PINS["fluentui-emoji-animated"],
      path,
    );
    done += 1;
    if (done % 200 === 0) {
      console.log(`  ${done}/${wantedDownloads.size}`);
    }
  });
  console.log("downloads complete — encoding…");

  // Encode per key
  const encodeJobs = [...targets.entries()].toSorted(([a], [b]) => a.localeCompare(b));
  const encoded: ManifestEmoji = {};
  const workBase = join(SRC_CACHE, "_work");
  let encodedCount = 0;
  await pool(encodeJobs, 4, async ([key, t]) => {
    const entry: ManifestEmoji[string] = {};
    const animLocal =
      t.animPng === undefined
        ? undefined
        : await download("fluentui-emoji-animated", PINS["fluentui-emoji-animated"], t.animPng);
    const staticLocal =
      t.staticPng === undefined
        ? undefined
        : await download("fluentui-emoji", PINS["fluentui-emoji"], t.staticPng);
    // s160: 3D preferred, else the animated first frame
    const stillSrc = staticLocal ?? animLocal;
    if (stillSrc !== undefined) {
      const s160 = await encodeStill(stillSrc, 160, ART_OUT);
      entry.s160 = { sha256: s160.sha256, bytes: s160.bytes };
      if (skinToneOf(key) === undefined) {
        // The bundled still is the same 160px encode the manifest names — same bytes, same sha.
        mkdirSync(ASSETS_160, { recursive: true });
        writeFileSync(join(ASSETS_160, `${s160.sha256}.webp`), readFileSync(s160.out));
        entry.b160 = { sha256: s160.sha256, bytes: s160.bytes };
      }
    }
    if (animLocal !== undefined) {
      const work = join(workBase, key.replaceAll("-", "_"));
      mkdirSync(work, { recursive: true });
      const a = await encodeAnimated(animLocal, work);
      entry.a160 = { sha256: a.sha256, bytes: a.bytes, frames: a.frames, durationMs: a.durationMs };
    }
    encoded[key] = entry;
    encodedCount += 1;
    if (encodedCount % 200 === 0) {
      console.log(`  encoded ${encodedCount}/${encodeJobs.length}`);
    }
  });

  if (encodeCacheDirty) {
    writeFileSync(ENCODE_CACHE, JSON.stringify(encodeCache));
    encodeCacheDirty = false;
  }

  // Size gate before staging bundled assets
  const bundleTotal = Object.values(encoded)
    .filter((e) => e.b160 !== undefined)
    .reduce((sum, e) => sum + e.b160!.bytes, 0);
  console.log(`bundled 160 still total: ${(bundleTotal / 1024 / 1024).toFixed(2)} MB`);
  if (bundleTotal > BUNDLE_CAP) {
    console.error(
      `bundled set is ${(bundleTotal / 1024 / 1024).toFixed(2)} MB > 5 MB — stopping before staging`,
    );
    process.exit(2);
  }

  // Manifest — sorted keys, stable output
  const sortedEmoji = Object.fromEntries(
    Object.entries(encoded).toSorted(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(
    join(PKG, "data/manifest.json"),
    jsonStable({ version: 1, sources: PINS, emoji: sortedEmoji }),
  );
  writeFileSync(join(PKG, "data/emoji.json"), jsonStable(buildEmojiJson()));
  // oxfmt expands compact arrays — format the generated file the way the repo formatter does.
  await run("bunx", ["oxfmt", join(PKG, "data/emoji.json")]);

  // bundled maps + orphan cleanup
  const b160Keys = Object.keys(sortedEmoji)
    .filter((k) => sortedEmoji[k]?.b160 !== undefined)
    .toSorted();
  const hashOf = (k: string) => sortedEmoji[k]!.b160!.sha256;
  writeFileSync(join(PKG, "src/bundled-native.gen.ts"), bundledNativeSource(b160Keys, hashOf));
  writeResolveFiles(PKG, sortedEmoji);
  writeFileSync(join(PKG, "src/known.gen.ts"), knownDataSource(sortedEmoji));
  writeFileSync(join(PKG, "src/qualified.gen.ts"), qualifiedSource());
  // *.gen.ts is excluded from oxfmt — the templates emit repo-formatted code directly.
  const wanted = new Set(b160Keys.map((k) => `${sortedEmoji[k]!.b160!.sha256}.webp`));
  for (const file of readdirSync(ASSETS_160).filter((f) => f.endsWith(".webp"))) {
    if (!wanted.has(file)) {
      rmSync(join(ASSETS_160, file));
    }
  }

  // Coverage report
  const animated = Object.keys(sortedEmoji).filter(
    (k) => sortedEmoji[k]?.a160 !== undefined,
  ).length;
  const still = Object.keys(sortedEmoji).filter(
    (k) => sortedEmoji[k]?.a160 === undefined && sortedEmoji[k]?.s160 !== undefined,
  ).length;
  const coveredKeys = new Set(Object.keys(sortedEmoji));
  const systemOnly = emojiJson.filter((e) => !coveredKeys.has(e.key)).length;
  const byVersion = new Map<number, { total: number; covered: number }>();
  for (const e of emojiJson) {
    const v = e.version;
    const row = byVersion.get(v) ?? { total: 0, covered: 0 };
    row.total += 1;
    if (coveredKeys.has(e.key)) {
      row.covered += 1;
    }
    byVersion.set(v, row);
  }
  const coverage = {
    fullyQualified: emojiJson.length,
    animated,
    static3d: still,
    systemOnly,
    byVersion: Object.fromEntries([...byVersion.entries()].toSorted(([a], [b]) => a - b)),
  };
  mkdirSync(ART_OUT, { recursive: true });
  writeFileSync(join(ART_OUT, "coverage.json"), jsonStable(coverage));
  console.log(JSON.stringify(coverage, null, 2));
  const cacheFiles = readdirSync(ART_OUT).filter((f) => f.endsWith(".webp")).length;
  const cacheBytes = readdirSync(ART_OUT)
    .filter((f) => f.endsWith(".webp"))
    .reduce((s, f) => s + readFileSync(join(ART_OUT, f)).length, 0);
  console.log(`asset cache: ${cacheFiles} files, ${(cacheBytes / 1024 / 1024).toFixed(2)} MB`);
}

if (import.meta.main) {
  await main();
}
