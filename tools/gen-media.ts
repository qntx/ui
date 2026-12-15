/** Generates the gallery's tiny audio/video fixtures with the system ffmpeg. */
import { spawnSync } from "node:child_process";
import { join } from "node:path";

type MediaCommand = {
  readonly output: string;
  readonly args: ReadonlyArray<string>;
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
    console.log(`generated ${command.output}`);
  }
  console.log(version);
}
