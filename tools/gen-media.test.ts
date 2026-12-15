import { describe, expect, it } from "vite-plus/test";

import { mediaCommands } from "./gen-media.ts";

describe("mediaCommands", () => {
  it("builds the four fixture encodes without invoking ffmpeg", () => {
    const commands = mediaCommands("/fixtures");
    expect(commands.map((command) => command.output)).toStrictEqual([
      "/fixtures/test-tone.m4a",
      "/fixtures/test-tone.webm",
      "/fixtures/test-pattern.mp4",
      "/fixtures/test-pattern.webm",
    ]);
    expect(commands[0]?.args).toContain("sine=frequency=440:sample_rate=44100");
    expect(commands[0]?.args).toContain("aac");
    expect(commands[1]?.args).toContain("sine=frequency=440:sample_rate=48000");
    expect(commands[1]?.args).toContain("libopus");
    expect(commands[2]?.args).toContain("testsrc2=size=320x180:rate=15");
    expect(commands[2]?.args).toContain("libx264");
    expect(commands[2]?.args).toContain("yuv420p");
    expect(commands[2]?.args).toContain("filter_units=remove_types=6");
    expect(commands[2]?.args).toContain("encoder=");
    expect(commands[3]?.args).toContain("testsrc2=size=320x180:rate=10");
    expect(commands[3]?.args).toContain("libvpx");
    for (const command of commands) {
      expect(command.args).toContain("-map_metadata");
      expect(command.args).toContain("+bitexact");
    }
  });
});
