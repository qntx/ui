/** Generates the gallery's tiny audio/video fixtures with the system ffmpeg. */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type MediaCommand = {
  readonly output: string;
  readonly args: ReadonlyArray<string>;
};

type EbmlElement = {
  readonly id: number;
  readonly start: number;
  readonly dataStart: number;
  readonly end: number;
  readonly total: number;
  readonly unknownSize: boolean;
};

const BITEXACT = [
  "-map_metadata",
  "-1",
  "-fflags",
  "+bitexact",
  "-flags:v",
  "+bitexact",
  "-flags:a",
  "+bitexact",
] as const;

const CLEAR_FORMAT_METADATA = ["-metadata", "encoder="] as const;
const CLEAR_AUDIO_METADATA = ["-metadata:s:a", "encoder="] as const;
const CLEAR_VIDEO_METADATA = ["-metadata:s:v", "encoder="] as const;

const EBML_SEGMENT = 0x18538067;
const EBML_INFO = 0x1549a966;
const EBML_MUXING_APP = 0x4d80;
const EBML_WRITING_APP = 0x5741;
const EBML_TAGS = 0x1254c367;
const EBML_VOID = 0xec;

function vintWidth(firstByte: number): number {
  for (let width = 1; width <= 8; width += 1) {
    if (Math.floor(firstByte / 2 ** (8 - width)) % 2 === 1) {
      return width;
    }
  }
  throw new Error("gen-media: invalid EBML integer");
}

function readElement(bytes: Uint8Array, offset: number): EbmlElement {
  if (offset >= bytes.length) {
    throw new Error("gen-media: truncated EBML element");
  }
  const idWidth = vintWidth(bytes[offset] ?? 0);
  if (idWidth > 4 || offset + idWidth >= bytes.length) {
    throw new Error("gen-media: invalid EBML element id");
  }
  let id = 0;
  for (let index = 0; index < idWidth; index += 1) {
    id = id * 256 + (bytes[offset + index] ?? 0);
  }
  const sizeOffset = offset + idWidth;
  const sizeWidth = vintWidth(bytes[sizeOffset] ?? 0);
  if (sizeOffset + sizeWidth > bytes.length) {
    throw new Error("gen-media: truncated EBML element size");
  }
  const firstSizeByte = bytes[sizeOffset] ?? 0;
  const valueMask = 2 ** (8 - sizeWidth) - 1;
  const unknownSize =
    firstSizeByte === 2 ** (9 - sizeWidth) - 1 &&
    bytes.slice(sizeOffset + 1, sizeOffset + sizeWidth).every((byte) => byte === 0xff);
  let size = firstSizeByte % (valueMask + 1);
  for (let index = 1; index < sizeWidth; index += 1) {
    size = size * 256 + (bytes[sizeOffset + index] ?? 0);
  }
  const dataStart = sizeOffset + sizeWidth;
  const end = unknownSize ? bytes.length : dataStart + size;
  if (!unknownSize && end > bytes.length) {
    throw new Error("gen-media: truncated EBML element data");
  }
  return {
    id,
    start: offset,
    dataStart,
    end,
    total: end - offset,
    unknownSize,
  };
}

function writeVoid(bytes: Uint8Array, element: EbmlElement): void {
  for (let width = 1; width <= 8; width += 1) {
    const payload = element.total - 1 - width;
    const maximum = 2 ** (7 * width) - 1;
    if (payload < 0 || payload > maximum) {
      continue;
    }
    let encoded = payload + 2 ** (7 * width);
    bytes.fill(0, element.start, element.end);
    bytes[element.start] = EBML_VOID;
    for (let index = width; index >= 1; index -= 1) {
      bytes[element.start + index] = encoded % 256;
      encoded = Math.floor(encoded / 256);
    }
    return;
  }
  throw new Error("gen-media: EBML element is too small to void");
}

function voidElement(bytes: Uint8Array, element: EbmlElement): void {
  if (element.unknownSize) {
    throw new Error("gen-media: cannot void an unknown-size EBML element");
  }
  writeVoid(bytes, element);
}

function stripSegment(bytes: Uint8Array, segment: EbmlElement): void {
  let offset = segment.dataStart;
  while (offset < segment.end) {
    const child = readElement(bytes, offset);
    if (child.end > segment.end) {
      throw new Error("gen-media: EBML child exceeds the segment");
    }
    if (child.id === EBML_TAGS) {
      voidElement(bytes, child);
    }
    if (child.id === EBML_INFO) {
      let infoOffset = child.dataStart;
      while (infoOffset < child.end) {
        const infoChild = readElement(bytes, infoOffset);
        if (infoChild.end > child.end) {
          throw new Error("gen-media: EBML child exceeds the info element");
        }
        if (infoChild.id === EBML_MUXING_APP || infoChild.id === EBML_WRITING_APP) {
          voidElement(bytes, infoChild);
        }
        infoOffset = infoChild.end;
      }
    }
    offset = child.end;
  }
}

export function stripWebmEncoderMetadata(input: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(input);
  let offset = 0;
  while (offset < bytes.length) {
    const element = readElement(bytes, offset);
    if (element.id === EBML_SEGMENT) {
      stripSegment(bytes, element);
      return bytes;
    }
    offset = element.end;
  }
  throw new Error("gen-media: WebM segment not found");
}

export function mediaCommands(directory: string): MediaCommand[] {
  const output = (name: string): string => join(directory, name);
  return [
    {
      output: output("test-tone.m4a"),
      args: [
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=44100",
        "-t",
        "2",
        "-ac",
        "1",
        "-c:a",
        "aac",
        "-ar",
        "44100",
        ...BITEXACT,
        ...CLEAR_FORMAT_METADATA,
        ...CLEAR_AUDIO_METADATA,
        output("test-tone.m4a"),
      ],
    },
    {
      output: output("test-tone.webm"),
      args: [
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=48000",
        "-t",
        "2",
        "-ac",
        "1",
        "-c:a",
        "libopus",
        "-ar",
        "48000",
        ...BITEXACT,
        output("test-tone.webm"),
      ],
    },
    {
      output: output("test-pattern.mp4"),
      args: [
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=320x180:rate=15",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=44100",
        "-t",
        "1.2",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-bsf:v",
        "filter_units=remove_types=6",
        "-c:a",
        "aac",
        "-ac",
        "1",
        "-ar",
        "44100",
        ...BITEXACT,
        ...CLEAR_FORMAT_METADATA,
        ...CLEAR_VIDEO_METADATA,
        ...CLEAR_AUDIO_METADATA,
        output("test-pattern.mp4"),
      ],
    },
    {
      output: output("test-pattern.webm"),
      args: [
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=320x180:rate=10",
        "-t",
        "1.2",
        "-an",
        "-c:v",
        "libvpx",
        "-pix_fmt",
        "yuv420p",
        ...BITEXACT,
        output("test-pattern.webm"),
      ],
    },
  ];
}

if (import.meta.main) {
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (probe.error !== undefined || probe.status !== 0) {
    throw new Error("gen-media: ffmpeg is required on PATH");
  }
  const [version] = probe.stdout.split("\n");
  const directory = join(import.meta.dirname, "..", "packages", "ui", "src", "gallery", "fixtures");
  for (const command of mediaCommands(directory)) {
    const result = spawnSync(
      "ffmpeg",
      ["-hide_banner", "-loglevel", "error", "-y", ...command.args],
      {
        stdio: "inherit",
      },
    );
    if (result.error !== undefined || result.status !== 0) {
      throw new Error(`gen-media: ffmpeg failed for ${command.output}`);
    }
    if (command.output.endsWith(".webm")) {
      writeFileSync(command.output, stripWebmEncoderMetadata(readFileSync(command.output)));
    }
    console.log(`generated ${command.output}`);
  }
  console.log(version);
}
