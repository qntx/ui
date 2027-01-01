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

  it("prefers bundled still over remote assets.still for base emoji and uses assets.still for unbundled skin tones", async () => {
    const stillSpy = jest.fn(
      (sha256: string, _bundled: boolean) => `https://cdn.example.test/still/${sha256}.webp`,
    );
    const assets: EmojiAssets = {
      still: stillSpy,
      animated: () => undefined,
    };
    await renderWithUi(
      <>
        <Emoji glyph="😀" alt="Base grinning" testID="native-base" />
        <Emoji glyph="👍🏽" alt="Toned thumbs up" testID="native-toned" />
      </>,
      assets,
    );

    const base = screen.getByTestId("native-base");
    expect(base.props["source"]).toStrictEqual([
      expect.objectContaining({ __packager_asset: true }),
    ]);

    const toned = screen.getByTestId("native-toned");
    expect(toned.props["source"]).toStrictEqual([
      expect.objectContaining({
        uri: expect.stringMatching(/^https:\/\/cdn\.example\.test\/still\/[0-9a-f]{64}\.webp$/),
      }),
    ]);
    expect(stillSpy).toHaveBeenCalledWith(expect.any(String), false);
    expect(stillSpy).not.toHaveBeenCalledWith(expect.any(String), true);
  });

  it("fires EmojiImage onLoad and onError and sizes inner image to size-full when onOpen is set", async () => {
    const onLoad = jest.fn();
    const onError = jest.fn();
    const onOpen = jest.fn();
    await renderWithUi(
      <>
        <EmojiImage
          src="https://cdn.example.test/custom/sticker.webp"
          alt=":sticker:"
          size="2xl"
          className="size-40"
          onOpen={onOpen}
          onLoad={onLoad}
          testID="native-sticker"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/broken2.webp"
          alt=":broken2:"
          onError={onError}
          testID="native-broken2"
        />
      </>,
    );

    const sticker = screen.getByTestId("native-sticker");
    expect(sticker.props["className"]).toContain("size-40");
    const innerImg = screen
      .getAllByLabelText(":sticker:")
      .find((node) => node.props["source"] !== undefined);
    expect(innerImg).toBeDefined();
    expect(innerImg?.props["className"]).toBe("size-full");
    await fireEvent(innerImg!, "load", { nativeEvent: {} });
    expect(onLoad).toHaveBeenCalledTimes(1);

    const broken = screen.getByTestId("native-broken2");
    await fireEvent(broken, "error", { nativeEvent: { error: "boom" } });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("native-broken2").props["children"]).toBe(":broken2:");
  });

  it("supports native onLongPress without capturing taps and keeps onOpen independent", async () => {
    const onOpen = jest.fn();
    const onLongPress = jest.fn();
    await renderWithUi(
      <>
        <EmojiImage
          src="https://cdn.example.test/custom/lp.webp"
          alt=":sticker-lp:"
          size="2xl"
          className="size-40"
          onLongPress={onLongPress}
          testID="native-lp"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/both.webp"
          alt=":sticker-both:"
          onOpen={onOpen}
          onLongPress={onLongPress}
          testID="native-both"
        />
      </>,
    );

    const lp = screen.getByTestId("native-lp");
    expect(lp.props["className"]).toContain("size-40");
    expect(lp.props["onPress"]).toBeUndefined();
    const lpInner = lp.children[0] as { props?: Record<string, unknown> };
    expect(lpInner.props?.["className"]).toBe("size-full");
    await fireEvent(lp, "longPress", { nativeEvent: { pageX: 10, pageY: 20 } });
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenLastCalledWith();

    const both = screen.getByTestId("native-both");
    await fireEvent.press(both);
    expect(onOpen).toHaveBeenCalledTimes(1);
    await fireEvent(both, "longPress", { nativeEvent: { pageX: 10, pageY: 20 } });
    expect(onLongPress).toHaveBeenCalledTimes(2);
  });

  it("retries native EmojiImage fresh when src transitions A fail to B load to A retry", async () => {
    const onLoad = jest.fn();
    const onError = jest.fn();
    const { rerender } = await renderWithUi(
      <EmojiImage
        src="https://cdn.example.test/custom/a.webp"
        alt=":retry:"
        onLoad={onLoad}
        onError={onError}
        testID="retry-img"
      />,
    );

    await fireEvent(screen.getByTestId("retry-img"), "error", {
      nativeEvent: { error: "failed A" },
    });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("retry-img").props["children"]).toBe(":retry:");

    await rerender(
      <UiProvider strings={testStrings}>
        <EmojiImage
          src="https://cdn.example.test/custom/b.webp"
          alt=":retry:"
          onLoad={onLoad}
          onError={onError}
          testID="retry-img"
        />
      </UiProvider>,
    );
    const imgB = screen.getByTestId("retry-img");
    expect(imgB.props["source"]).toStrictEqual([{ uri: "https://cdn.example.test/custom/b.webp" }]);
    await fireEvent(imgB, "load", { nativeEvent: {} });
    expect(onLoad).toHaveBeenCalledTimes(1);

    await rerender(
      <UiProvider strings={testStrings}>
        <EmojiImage
          src="https://cdn.example.test/custom/a.webp"
          alt=":retry:"
          onLoad={onLoad}
          onError={onError}
          testID="retry-img"
        />
      </UiProvider>,
    );
    const imgA = screen.getByTestId("retry-img");
    expect(imgA.props["source"]).toStrictEqual([{ uri: "https://cdn.example.test/custom/a.webp" }]);
    await fireEvent(imgA, "load", { nativeEvent: {} });
    expect(onLoad).toHaveBeenCalledTimes(2);
  });

  it("falls back from failed native animation to unbundled still and releases the playback slot", async () => {
    const ids = Array.from({ length: 6 }, (_, i) => i);
    await renderWithUi(
      <>
        <Emoji glyph="👍🏽" animate alt="Toned anim" testID="toned-anim" />
        {ids.map((i) => (
          <Emoji key={i} glyph="😀" animate alt={`Slot ${i}`} testID={`toned-slot-${i}`} />
        ))}
      </>,
      sampleAssets,
    );

    const toned = screen.getByTestId("toned-anim");
    expect(toned.props["source"]).toStrictEqual([
      expect.objectContaining({ uri: expect.stringContaining("/anim/") }),
    ]);
    expect(toned.props["autoplay"]).toBe(true);
    expect(screen.getByTestId("toned-slot-5").props["autoplay"]).toBe(false);

    await fireEvent(toned, "error", { nativeEvent: { error: "anim failed" } });

    const stillFallback = screen.getByTestId("toned-anim");
    expect(stillFallback.props["source"]).toStrictEqual([
      expect.objectContaining({ uri: expect.stringContaining("/still/") }),
    ]);
    expect(stillFallback.props["autoplay"]).toBe(false);
    expect(screen.getByTestId("toned-slot-5").props["autoplay"]).toBe(true);

    await fireEvent(stillFallback, "error", { nativeEvent: { error: "still failed" } });
    expect(screen.getByTestId("toned-anim").props["children"]).toBe("👍🏽");
    expect(screen.getByTestId("toned-slot-5").props["autoplay"]).toBe(true);
  });

  it("keeps interactive decorative native EmojiImage hosts accessible while hiding inner art and bare decorative EmojiAlt", async () => {
    const onOpen = jest.fn();
    const onLongPress = jest.fn();
    await renderWithUi(
      <>
        <EmojiImage
          src="https://cdn.example.test/custom/d1.webp"
          alt=":deco-open:"
          decorative
          onOpen={onOpen}
          testID="native-deco-open"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/d2.webp"
          alt=":deco-lp:"
          decorative
          onLongPress={onLongPress}
          testID="native-deco-lp"
        />
        <EmojiImage src={undefined} alt=":deco-missing:" decorative testID="native-deco-missing" />
        <EmojiImage
          src="https://cdn.example.test/custom/err.webp"
          alt=":deco-err:"
          decorative
          testID="native-deco-err"
        />
        <EmojiAlt alt=":readable:" testID="native-readable-alt" />
      </>,
    );

    const decoOpen = screen.getByTestId("native-deco-open");
    expect(decoOpen.props["accessible"]).toBe(true);
    expect(decoOpen.props["accessibilityLabel"]).toBe(":deco-open:");
    const decoOpenImg = decoOpen.children[0] as { props?: Record<string, unknown> };
    expect(decoOpenImg.props?.["accessibilityElementsHidden"]).toBe(true);
    expect(decoOpenImg.props?.["importantForAccessibility"]).toBe("no");
    expect(decoOpenImg.props?.["accessibilityLabel"]).toBe("");

    const decoLp = screen.getByTestId("native-deco-lp");
    expect(decoLp.props["accessible"]).toBe(true);
    expect(decoLp.props["accessibilityLabel"]).toBe(":deco-lp:");
    const decoLpImg = decoLp.children[0] as { props?: Record<string, unknown> };
    expect(decoLpImg.props?.["accessibilityElementsHidden"]).toBe(true);
    expect(decoLpImg.props?.["importantForAccessibility"]).toBe("no");

    const missing = screen.getByTestId("native-deco-missing", { includeHiddenElements: true });
    expect(missing.props["accessible"]).toBe(false);
    expect(missing.props["accessibilityElementsHidden"]).toBe(true);
    expect(missing.props["importantForAccessibility"]).toBe("no");
    expect(missing.props["accessibilityLabel"]).toBeUndefined();

    await fireEvent(
      screen.getByTestId("native-deco-err", { includeHiddenElements: true }),
      "error",
      {
        nativeEvent: { error: "err" },
      },
    );
    const errored = screen.getByTestId("native-deco-err", { includeHiddenElements: true });
    expect(errored.props["accessible"]).toBe(false);
    expect(errored.props["accessibilityElementsHidden"]).toBe(true);
    expect(errored.props["importantForAccessibility"]).toBe("no");
    expect(errored.props["accessibilityLabel"]).toBeUndefined();

    const readable = screen.getByTestId("native-readable-alt");
    expect(readable.props["accessible"]).toBe(true);
    expect(readable.props["accessibilityLabel"]).toBe(":readable:");
    expect(readable.props["children"]).toBe(":readable:");
  });
});
