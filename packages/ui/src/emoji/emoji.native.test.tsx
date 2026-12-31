// @spec EMOJI-RENDER
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { Emoji, EmojiAlt, EmojiAssetsProvider, EmojiImage, EmojiText } from "./index";
import type { EmojiAssets } from "./index";

let mockReducedMotion = false;
jest.mock("../hooks/use-reduced-motion", () => ({
  useReducedMotion: () => mockReducedMotion,
}));

const sampleAssets: EmojiAssets = {
  still: (sha256) => `https://cdn.example.test/still/${sha256}.webp`,
  animated: (sha256) => `https://cdn.example.test/anim/${sha256}.webp`,
};

async function renderWithUi(node: React.ReactElement, assets?: EmojiAssets) {
  const inner =
    assets === undefined ? node : <EmojiAssetsProvider value={assets}>{node}</EmojiAssetsProvider>;
  return render(<UiProvider strings={testStrings}>{inner}</UiProvider>);
}

describe("emoji rendering (native)", () => {
  beforeEach(() => {
    mockReducedMotion = false;
  });

  it("renders bundled Unicode still, animated art, custom image, alt fallback, and inline text", async () => {
    const onOpen = jest.fn();
    await renderWithUi(
      <>
        <Emoji glyph="😀" alt="Grinning face" testID="bundled-emoji" />
        <Emoji glyph="😀" animate alt="Animated grinning" testID="animated-emoji" />
        <EmojiImage
          src="https://cdn.example.test/custom/wave.webp"
          stillSrc="https://cdn.example.test/custom/wave-still.webp"
          alt=":wave:"
          animate
          onOpen={onOpen}
          testID="custom-emoji"
        />
        <EmojiAlt alt=":fallback:" testID="alt-only" />
        <EmojiText
          testID="emoji-text"
          parts={[
            { type: "text", text: "Hi " },
            { type: "glyph", glyph: "😀" },
            { type: "image", src: "https://cdn.example.test/custom/spark.webp", alt: ":spark:" },
          ]}
        />
      </>,
      sampleAssets,
    );

    const bundled = screen.getByTestId("bundled-emoji");
    expect(bundled.props["accessibilityLabel"]).toBe("Grinning face");

    const custom = screen.getByTestId("custom-emoji");
    expect(custom.props["accessibilityLabel"]).toBe(":wave:");
    await fireEvent.press(custom);
    expect(onOpen).toHaveBeenCalledTimes(1);

    const alt = screen.getByTestId("alt-only");
    expect(alt.props["children"]).toBe(":fallback:");

    expect(screen.getByTestId("emoji-text")).toBeDefined();
  });

  it("degrades animated emoji to static when reduced motion is enabled", async () => {
    mockReducedMotion = true;
    await renderWithUi(
      <EmojiImage
        src="https://cdn.example.test/custom/wave.webp"
        stillSrc="https://cdn.example.test/custom/wave-still.webp"
        alt=":wave:"
        animate
        testID="reduced-custom"
      />,
    );
    const img = screen.getByTestId("reduced-custom");
    expect(img.props["source"]).toStrictEqual([
      { uri: "https://cdn.example.test/custom/wave-still.webp" },
    ]);
    expect(img.props["autoplay"]).toBe(false);
  });

  it("falls back to EmojiAlt for invalid URLs and unknown Unicode glyphs", async () => {
    await renderWithUi(
      <>
        <Emoji glyph={"\u{E000}"} size="xl" alt="Unknown" testID="unknown-unicode" />
        <EmojiImage
          src={["java", "script:alert(1)"].join("")}
          alt=":hostile:"
          testID="hostile-url"
        />
        <EmojiImage src="/\\evil.example/a.png" alt=":backslash:" testID="backslash-url" />
        <EmojiImage src="" alt=":empty:" testID="empty-url" />
      </>,
      sampleAssets,
    );
    const unknown = screen.getByTestId("unknown-unicode");
    expect(unknown.props["children"]).toBe("\u{E000}");
    expect(unknown.props["className"]).toContain("size-12");
    expect(screen.getByTestId("hostile-url").props["children"]).toBe(":hostile:");
    expect(screen.getByTestId("backslash-url").props["children"]).toBe(":backslash:");
    expect(screen.getByTestId("empty-url").props["children"]).toBe(":empty:");
  });

  it("falls back to bundled art and releases animated slot when remote emoji errors", async () => {
    const ids = Array.from({ length: 7 }, (_, i) => i);
    await renderWithUi(
      <>
        <Emoji glyph="😀" animate size="lg" alt="Remote fail" testID="remote-fail-emoji" />
        {ids.slice(1).map((i) => (
          <Emoji
            key={i}
            glyph="😀"
            animate
            size="md"
            alt={`Slot ${i}`}
            testID={`native-slot-${i}`}
          />
        ))}
      </>,
      sampleAssets,
    );

    const remoteFail = screen.getByTestId("remote-fail-emoji");
    expect(remoteFail.props["autoplay"]).toBe(true);
    expect(screen.getByTestId("native-slot-6").props["autoplay"]).toBe(false);

    await fireEvent(remoteFail, "error", { nativeEvent: { error: "network failed" } });

    const fallback = screen.getByTestId("remote-fail-emoji");
    expect(fallback.props["source"]).toStrictEqual([
      expect.objectContaining({ __packager_asset: true }),
    ]);
    expect(fallback.props["autoplay"]).toBe(false);
    expect(fallback.props["className"]).toContain("size-9");
    expect(screen.getByTestId("native-slot-6").props["autoplay"]).toBe(true);
  });

  it("falls back to EmojiAlt when custom image fails to load", async () => {
    await renderWithUi(
      <EmojiImage
        src="https://cdn.example.test/custom/broken.webp"
        alt=":broken:"
        testID="broken-custom"
      />,
    );
    const img = screen.getByTestId("broken-custom");
    await fireEvent(img, "error", { nativeEvent: { error: "load failed" } });
    expect(screen.getByTestId("broken-custom").props["children"]).toBe(":broken:");
  });
});
