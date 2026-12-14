import { describe, expect, it } from "vite-plus/test";

import { mediaCommands, stripWebmEncoderMetadata } from "./gen-media.ts";

function ebmlElement(id: ReadonlyArray<number>, payload: Uint8Array): Uint8Array {
  if (payload.length > 126) {
    throw new Error("test fixture only supports one-byte EBML sizes");
  }
  return new Uint8Array([...id, 0x80 + payload.length, ...payload]);
}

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

describe("stripWebmEncoderMetadata", () => {
  it("voids writing-app and encoder-tag elements", () => {
    const text = (value: string): Uint8Array => new TextEncoder().encode(value);
    const muxingApp = ebmlElement([0x4d, 0x80], text("Lavf"));
    const writingApp = ebmlElement([0x57, 0x41], text("Lavf"));
    const info = ebmlElement(
      [0x15, 0x49, 0xa9, 0x66],
      new Uint8Array([...muxingApp, ...writingApp]),
    );
    const tags = ebmlElement([0x12, 0x54, 0xc3, 0x67], text("Lavc libopus"));
    const segment = ebmlElement([0x18, 0x53, 0x80, 0x67], new Uint8Array([...info, ...tags]));

    const stripped = stripWebmEncoderMetadata(segment);
    const decoded = new TextDecoder().decode(stripped);

    expect(stripped).toHaveLength(segment.length);
    expect(decoded).not.toContain("Lavf");
    expect(decoded).not.toContain("Lavc");
    expect(stripped.filter((byte) => byte === 0xec)).toHaveLength(3);
  });
});
