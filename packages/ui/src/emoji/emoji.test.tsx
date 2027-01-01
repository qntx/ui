// @spec EMOJI-RENDER
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { emojiResolution, loadEmojiResolution } from "@qntx/ui-emoji";

import { testStrings } from "../../test-support/strings";
import { ItemVisibilityContext } from "../media/item-visibility";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { PressableSurface } from "../primitives/pressable-surface";
import { UiProvider } from "../provider/ui-provider";
import { Emoji, EmojiAlt, EmojiAssetsProvider, EmojiImage, EmojiText } from "./index";
import type { EmojiAssets } from "./index";
import { useAnimated } from "./use-animated";

const GIF_DATA_URI =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

let reducedMotion = false;
const motionListeners = new Set<(event: MediaQueryListEvent) => void>();

function mockMatchMedia(): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (query === "(prefers-reduced-motion: reduce)") {
        motionListeners.add(listener);
      }
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (query === "(prefers-reduced-motion: reduce)") {
        motionListeners.delete(listener);
      }
    },
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }));
}

function setReducedMotion(next: boolean): void {
  reducedMotion = next;
  const event = {
    matches: next,
    media: "(prefers-reduced-motion: reduce)",
  } as MediaQueryListEvent;
  for (const listener of motionListeners) {
    listener(event);
  }
}

function stubCanvas2d(): {
  readonly clearRect: ReturnType<typeof vi.fn>;
  readonly drawImage: ReturnType<typeof vi.fn>;
} {
  const clearRect = vi.fn();
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect,
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  return { clearRect, drawImage };
}

function setNaturalSize(img: HTMLImageElement, width: number, height: number): void {
  Object.defineProperty(img, "naturalWidth", { value: width, configurable: true });
  Object.defineProperty(img, "naturalHeight", { value: height, configurable: true });
}

function mockHostRect(el: HTMLElement, width: number, height: number): void {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    width,
    height,
    top: 0,
    right: width,
    bottom: height,
    left: 0,
    toJSON: () => ({}),
  });
}

function makeNavigation(): Navigation {
  return {
    push: vi.fn((_href: string): void => undefined),
    replace: vi.fn((_href: string): void => undefined),
    setSearch: vi.fn(),
    back: vi.fn((): void => undefined),
    canGoBack: () => false,
    preload: vi.fn((_href: string): void => undefined),
    home: () => undefined,
    pushOverlay: () => () => undefined,
  };
}

function animatedDurationOf(glyph: string): number {
  const res = emojiResolution(glyph);
  if (res?.type !== "animated") {
    throw new Error(`expected animated emoji resolution for ${glyph}`);
  }
  return res.animated.durationMs;
}

const sampleAssets: EmojiAssets = {
  still: (sha256) => `https://cdn.example.test/still/${sha256}.webp`,
  animated: (sha256) => `https://cdn.example.test/anim/${sha256}.webp`,
};

const bundledRoutedStill = (sha256: string, bundled: boolean): string =>
  bundled ? `/emoji/160/${sha256}.webp` : `https://cdn.example.test/still/${sha256}.webp`;

function renderWithUi(node: React.ReactElement, assets?: EmojiAssets) {
  const inner =
    assets === undefined ? node : <EmojiAssetsProvider value={assets}>{node}</EmojiAssetsProvider>;
  return render(<UiProvider strings={testStrings}>{inner}</UiProvider>);
}

describe("emoji rendering", () => {
  beforeEach(() => {
    reducedMotion = false;
    motionListeners.clear();
    mockMatchMedia();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders_unicode_and_custom_emoji", async () => {
    const onOpen = vi.fn();
    renderWithUi(
      <div>
        <Emoji glyph="😀" animate alt="Grinning face" size="lg" testID="unicode-emoji" />
        <EmojiImage
          src="https://cdn.example.test/custom/wave.webp"
          stillSrc="https://cdn.example.test/custom/wave-still.webp"
          alt=":wave:"
          animate
          size="md"
          onOpen={onOpen}
          testID="custom-emoji"
        />
        <EmojiAlt alt=":missing:" size="sm" testID="alt-only" />
        <EmojiText
          testID="emoji-text"
          parts={[
            { type: "text", text: "Hello " },
            { type: "glyph", glyph: "😀" },
            { type: "text", text: " " },
            { type: "image", src: "https://cdn.example.test/custom/spark.webp", alt: ":spark:" },
          ]}
        />
      </div>,
      sampleAssets,
    );

    const unicode = screen.getByTestId("unicode-emoji");
    await waitFor(() => {
      const img = unicode.querySelector("img");
      expect(img).not.toBeNull();
      expect(img?.getAttribute("src")).toContain("/anim/");
      expect(img?.getAttribute("alt")).toBe("Grinning face");
    });
    expect(unicode.dataset["slot"]).toBe("emoji");
    expect(unicode.dataset["animated"]).toBe("true");

    const custom = screen.getByTestId("custom-emoji");
    expect(custom.dataset["slot"]).toBe("emoji-image");
    expect(custom.dataset["animated"]).toBe("true");
    const customImg = custom.querySelector("img");
    expect(customImg?.getAttribute("src")).toBe("https://cdn.example.test/custom/wave.webp");
    expect(customImg?.getAttribute("alt")).toBe(":wave:");
    fireEvent.click(custom);
    expect(onOpen).toHaveBeenCalledTimes(1);

    const altOnly = screen.getByTestId("alt-only");
    expect(altOnly.dataset["slot"]).toBe("emoji-alt");
    expect(altOnly.dataset["broken"]).toBe("true");
    expect(altOnly.textContent).toBe(":missing:");

    const text = screen.getByTestId("emoji-text");
    expect(text.textContent).toContain("Hello");
    expect(text.querySelector('[data-slot="emoji"]')).not.toBeNull();
    expect(text.querySelector('img[alt=":spark:"]')).not.toBeNull();
  });

  it("renders static frames when reduced motion is active", async () => {
    reducedMotion = true;
    mockMatchMedia();
    renderWithUi(
      <div>
        <Emoji glyph="😀" animate alt="Grinning face" testID="reduced-unicode" />
        <EmojiImage
          src="https://cdn.example.test/custom/wave.webp"
          stillSrc="https://cdn.example.test/custom/wave-still.webp"
          alt=":wave:"
          animate
          testID="reduced-custom"
        />
      </div>,
      sampleAssets,
    );

    const unicode = screen.getByTestId("reduced-unicode");
    await waitFor(() => {
      const img = unicode.querySelector("img");
      expect(img).not.toBeNull();
      expect(img?.getAttribute("src")).toContain("/still/");
    });
    expect(unicode.dataset["still"]).toBe("true");
    expect(Object.hasOwn(unicode.dataset, "animated")).toBe(false);

    const custom = screen.getByTestId("reduced-custom");
    expect(custom.dataset["still"]).toBe("true");
    expect(custom.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.test/custom/wave-still.webp",
    );
  });

  it("enforces the six-slot playback cap and frees slots on unmount", () => {
    const ids = Array.from({ length: 7 }, (_, i) => i);
    const { rerender } = renderWithUi(
      <div>
        {ids.map((i) => (
          <EmojiImage
            key={i}
            src={`https://cdn.example.test/custom/${i}.webp`}
            stillSrc={`https://cdn.example.test/custom/${i}-still.webp`}
            alt={`:c${i}:`}
            animate
            testID={`slot-${i}`}
          />
        ))}
      </div>,
    );

    const animatedCount = ids.filter(
      (i) => screen.getByTestId(`slot-${i}`).dataset["animated"] === "true",
    ).length;
    expect(animatedCount).toBe(6);
    expect(screen.getByTestId("slot-6").dataset["still"]).toBe("true");

    rerender(
      <UiProvider strings={testStrings}>
        <div>
          {ids.slice(1).map((i) => (
            <EmojiImage
              key={i}
              src={`https://cdn.example.test/custom/${i}.webp`}
              stillSrc={`https://cdn.example.test/custom/${i}-still.webp`}
              alt={`:c${i}:`}
              animate
              testID={`slot-${i}`}
            />
          ))}
        </div>
      </UiProvider>,
    );
    expect(screen.getByTestId("slot-6").dataset["animated"]).toBe("true");
  });

  it("stays static when item visibility is false", () => {
    renderWithUi(
      <ItemVisibilityContext value={{ index: 0, visible: false }}>
        <EmojiImage
          src="https://cdn.example.test/custom/hidden.webp"
          stillSrc="https://cdn.example.test/custom/hidden-still.webp"
          alt=":hidden:"
          animate
          testID="hidden-emoji"
        />
      </ItemVisibilityContext>,
    );
    const el = screen.getByTestId("hidden-emoji");
    expect(el.dataset["still"]).toBe("true");
    expect(el.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.test/custom/hidden-still.webp",
    );
  });

  it("falls back to accessible glyph or shortcode on missing, unknown, hostile, or failed assets", async () => {
    const hostileUrls = [
      "",
      "   ",
      undefined,
      ["java", "script:alert(1)"].join(""),
      "data:text/html,<script>alert(1)</script>",
      "//evil.example/a.png",
      String.raw`/\evil.example/a.png`,
      "vbscript:msgbox(1)",
    ];
    renderWithUi(
      <div>
        <Emoji glyph="😀" testID="provider-emoji" />
        <Emoji glyph={"\u{E000}"} alt="Unknown glyph" testID="unknown-unicode" />
        <Emoji glyph="not-an-emoji" testID="non-emoji-string" />
        <Emoji glyph="😀" alt="Broken unicode" testID="broken-unicode" />
        <EmojiImage src="/emoji/ok.png" alt=":relative-ok:" testID="relative-ok" />
        {hostileUrls.map((url, index) => (
          <EmojiImage key={index} src={url} alt={`:bad${index}:`} testID={`bad-custom-${index}`} />
        ))}
        <EmojiImage
          src="https://cdn.example.test/custom/missing.webp"
          alt=":missing-img:"
          testID="error-custom"
        />
      </div>,
      sampleAssets,
    );

    await waitFor(() => {
      expect(screen.getByTestId("provider-emoji").querySelector("img")).not.toBeNull();
    });
    expect(screen.getByTestId("relative-ok").querySelector("img")?.getAttribute("src")).toBe(
      "/emoji/ok.png",
    );
    expect(screen.getByTestId("unknown-unicode").querySelector("img")).toBeNull();
    expect(screen.getByTestId("unknown-unicode").getAttribute("aria-label")).toBe("Unknown glyph");
    expect(screen.getByTestId("unknown-unicode").textContent).toBe("\u{E000}");

    expect(screen.getByTestId("non-emoji-string").querySelector("img")).toBeNull();
    expect(screen.getByTestId("non-emoji-string").textContent).toBe("not-an-emoji");

    const brokenUnicode = screen.getByTestId("broken-unicode");
    await waitFor(() => {
      expect(brokenUnicode.querySelector("img")).not.toBeNull();
    });
    fireEvent.error(brokenUnicode.querySelector("img")!);
    expect(brokenUnicode.querySelector("img")).toBeNull();
    expect(brokenUnicode.dataset["broken"]).toBe("true");
    expect(brokenUnicode.getAttribute("aria-label")).toBe("Broken unicode");
    expect(brokenUnicode.textContent).toBe("😀");

    for (let index = 0; index < hostileUrls.length; index++) {
      const node = screen.getByTestId(`bad-custom-${index}`);
      expect(node.dataset["slot"]).toBe("emoji-alt");
      expect(node.dataset["broken"]).toBe("true");
      expect(node.textContent).toBe(`:bad${index}:`);
    }

    const errorCustom = screen.getByTestId("error-custom");
    fireEvent.error(errorCustom.querySelector("img")!);
    expect(screen.getByTestId("error-custom").dataset["slot"]).toBe("emoji-alt");
    expect(screen.getByTestId("error-custom").textContent).toBe(":missing-img:");
  });

  it("renders system glyph without img when no EmojiAssetsProvider is mounted", () => {
    renderWithUi(<Emoji glyph="😀" alt="Smile" testID="plain-glyph" />);
    const el = screen.getByTestId("plain-glyph");
    expect(el.querySelector("img")).toBeNull();
    expect(el.textContent).toBe("😀");
    expect(el.getAttribute("aria-label")).toBe("Smile");
  });

  it("hides decorative emoji from assistive tech", () => {
    renderWithUi(<Emoji glyph="😀" decorative testID="deco-emoji" />);
    const el = screen.getByTestId("deco-emoji");
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });

  it("resets EmojiImage still-frame failure when src changes under reduced motion", () => {
    reducedMotion = true;
    mockMatchMedia();
    const { rerender } = renderWithUi(
      <EmojiImage
        src="https://cdn.example.test/custom/broken.webp"
        alt=":recover:"
        animate
        testID="recover-img"
      />,
    );

    const brokenImg = screen.getByTestId("recover-img").querySelector("img");
    expect(brokenImg).not.toBeNull();
    fireEvent.error(brokenImg!);
    expect(screen.getByTestId("recover-img").dataset["slot"]).toBe("emoji-alt");

    rerender(
      <UiProvider strings={testStrings}>
        <EmojiImage
          src="https://cdn.example.test/custom/recovered.webp"
          alt=":recover:"
          animate
          testID="recover-img"
        />
      </UiProvider>,
    );

    const recovered = screen.getByTestId("recover-img");
    expect(recovered.dataset["slot"]).toBe("emoji-image");
    expect(recovered.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.test/custom/recovered.webp",
    );
  });

  it("settles on glyph fallback when both animated and still URLs fail", async () => {
    const recoveredAssets: EmojiAssets = {
      still: (sha256) => `https://cdn.example.test/recovered-still/${sha256}.webp`,
      animated: (sha256) => `https://cdn.example.test/recovered-anim/${sha256}.webp`,
    };
    const { rerender } = renderWithUi(
      <Emoji glyph="😀" animate alt="Broken animated" testID="broken-anim-and-still" />,
      sampleAssets,
    );

    const broken = screen.getByTestId("broken-anim-and-still");
    await waitFor(() => {
      expect(broken.querySelector("img")?.getAttribute("src")).toContain("/anim/");
    });

    fireEvent.error(broken.querySelector("img")!);
    expect(broken.dataset["still"]).toBe("true");
    expect(broken.querySelector("img")?.getAttribute("src")).toContain("/still/");

    fireEvent.error(broken.querySelector("img")!);
    expect(broken.querySelector("img")).toBeNull();
    expect(broken.dataset["broken"]).toBe("true");
    expect(broken.getAttribute("aria-label")).toBe("Broken animated");
    expect(broken.textContent).toBe("😀");

    rerender(
      <UiProvider strings={testStrings}>
        <EmojiAssetsProvider value={recoveredAssets}>
          <Emoji glyph="😀" animate alt="Broken animated" testID="broken-anim-and-still" />
        </EmojiAssetsProvider>
      </UiProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByTestId("broken-anim-and-still").querySelector("img")?.getAttribute("src"),
      ).toContain("/recovered-anim/");
    });
  });

  it("releases and keeps playback slot free when animated emoji falls back to still and glyph", async () => {
    const waitingSlots = Array.from({ length: 6 }, (_, i) => i);
    const { rerender } = renderWithUi(
      <div>
        <Emoji glyph="😀" animate alt="Broken slot" testID="broken-slot-emoji" />
      </div>,
      sampleAssets,
    );

    const broken = screen.getByTestId("broken-slot-emoji");
    await waitFor(() => {
      expect(broken.querySelector("img")?.getAttribute("src")).toContain("/anim/");
    });

    rerender(
      <UiProvider strings={testStrings}>
        <EmojiAssetsProvider value={sampleAssets}>
          <div>
            <Emoji glyph="😀" animate alt="Broken slot" testID="broken-slot-emoji" />
            {waitingSlots.map((i) => (
              <EmojiImage
                key={i}
                src={`https://cdn.example.test/custom/slot-${i}.webp`}
                stillSrc={`https://cdn.example.test/custom/slot-${i}-still.webp`}
                alt={`:slot${i}:`}
                animate
                testID={`anim-slot-${i}`}
              />
            ))}
          </div>
        </EmojiAssetsProvider>
      </UiProvider>,
    );
    expect(screen.getByTestId("anim-slot-5").dataset["still"]).toBe("true");

    fireEvent.error(broken.querySelector("img")!);
    expect(broken.querySelector("img")?.getAttribute("src")).toContain("/still/");
    expect(screen.getByTestId("anim-slot-5").dataset["animated"]).toBe("true");

    fireEvent.error(broken.querySelector("img")!);
    expect(broken.querySelector("img")).toBeNull();
    expect(broken.dataset["broken"]).toBe("true");
    expect(screen.getByTestId("anim-slot-5").dataset["animated"]).toBe("true");
  });

  it("passes bundled flag to EmojiAssets.still for bundled vs unbundled emoji", async () => {
    const stillSpy = vi.fn(bundledRoutedStill);
    const assets: EmojiAssets = {
      still: stillSpy,
      animated: () => undefined,
    };
    renderWithUi(
      <div>
        <Emoji glyph="😀" alt="Grinning face" testID="bundled-flag-true" />
        <Emoji glyph="👍🏽" alt="Thumbs up medium" testID="bundled-flag-false" />
      </div>,
      assets,
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("bundled-flag-true").querySelector("img")?.getAttribute("src"),
      ).toMatch(/^\/emoji\/160\/[0-9a-f]{64}\.webp$/);
      expect(
        screen.getByTestId("bundled-flag-false").querySelector("img")?.getAttribute("src"),
      ).toMatch(/^https:\/\/cdn\.example\.test\/still\/[0-9a-f]{64}\.webp$/);
    });
    expect(stillSpy).toHaveBeenCalledWith(expect.any(String), true);
    expect(stillSpy).toHaveBeenCalledWith(expect.any(String), false);
  });

  it("fires EmojiImage onLoad and onError and stops propagation on onOpen click", () => {
    const onLoad = vi.fn();
    const onError = vi.fn();
    const onOpen = vi.fn();
    const onParentClick = vi.fn();
    renderWithUi(
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- tests stopPropagation against an enclosing card click handler
      <div onClick={onParentClick}>
        <EmojiImage
          src="https://cdn.example.test/custom/ok.webp"
          alt=":ok:"
          onLoad={onLoad}
          onOpen={onOpen}
          testID="img-load-open"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/fail.webp"
          alt=":fail:"
          onError={onError}
          testID="img-error"
        />
      </div>,
    );

    const okContainer = screen.getByTestId("img-load-open");
    fireEvent.load(okContainer.querySelector("img")!);
    expect(onLoad).toHaveBeenCalledTimes(1);

    fireEvent.click(okContainer);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();

    const failImg = screen.getByTestId("img-error").querySelector("img")!;
    fireEvent.error(failImg);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("img-error").dataset["slot"]).toBe("emoji-alt");
  });

  it("freezes animated images without stillSrc on initial autoplay-off and live pause without double-firing onLoad", async () => {
    const { drawImage } = stubCanvas2d();
    const onLoadStill = vi.fn();
    const onLoadLive = vi.fn();

    renderWithUi(
      <div>
        <EmojiImage
          src={GIF_DATA_URI}
          alt=":gif-still:"
          animate={false}
          onLoad={onLoadStill}
          testID="gif-still"
        />
        <EmojiImage
          src={GIF_DATA_URI}
          alt=":gif-live:"
          animate
          onLoad={onLoadLive}
          testID="gif-live"
        />
      </div>,
    );

    const stillHost = screen.getByTestId("gif-still");
    const stillImg = stillHost.querySelector("img")!;
    expect(stillHost.dataset["still"]).toBe("true");
    expect(stillImg.className).toContain("hidden");
    await waitFor(() => {
      expect(onLoadStill).toHaveBeenCalledTimes(1);
    });
    const stillCanvas = stillHost.querySelector("canvas");
    expect(stillCanvas).not.toBeNull();
    expect(stillCanvas!.width).toBeGreaterThan(0);
    expect(stillCanvas!.height).toBeGreaterThan(0);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(drawImage.mock.calls[0]?.[0]).toBe(stillImg);

    const liveHost = screen.getByTestId("gif-live");
    const liveImg = liveHost.querySelector("img")!;
    expect(liveHost.dataset["animated"]).toBe("true");
    expect(liveImg.className).not.toContain("hidden");
    expect(liveHost.querySelector("canvas")).toBeNull();
    await waitFor(() => {
      expect(onLoadLive).toHaveBeenCalledTimes(1);
    });
    expect(drawImage).toHaveBeenCalledTimes(1);

    act(() => {
      setReducedMotion(true);
    });

    expect(liveHost.dataset["still"]).toBe("true");
    expect(liveImg.className).toContain("hidden");
    expect(liveHost.querySelector("canvas")).not.toBeNull();
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(drawImage.mock.calls[1]?.[0]).toBe(liveImg);
    expect(onLoadLive).toHaveBeenCalledTimes(1);
  });

  it("supports web onLongPress via contextmenu while keeping onOpen click independent", () => {
    const onOpen = vi.fn();
    const onLongPress = vi.fn();
    const onParentContext = vi.fn();
    const onParentClick = vi.fn();
    renderWithUi(
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- verifies stopPropagation against parent handlers
      <div onClick={onParentClick} onContextMenu={onParentContext}>
        <EmojiImage
          src="https://cdn.example.test/custom/lp.webp"
          alt=":lp:"
          onLongPress={onLongPress}
          testID="web-lp"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/both.webp"
          alt=":both:"
          onOpen={onOpen}
          onLongPress={onLongPress}
          testID="web-both"
        />
      </div>,
    );

    const lp = screen.getByTestId("web-lp");
    const prevented = !fireEvent.contextMenu(lp);
    expect(prevented).toBe(true);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onParentContext).not.toHaveBeenCalled();

    const both = screen.getByTestId("web-both");
    fireEvent.click(both);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();

    fireEvent.contextMenu(both);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(2);
    expect(onParentContext).not.toHaveBeenCalled();
  });

  it("keeps interactive decorative EmojiImage hosts labeled while hiding inner art and bare decorative EmojiAlt", () => {
    const onOpen = vi.fn();
    const onLongPress = vi.fn();
    renderWithUi(
      <div>
        <EmojiImage
          src="https://cdn.example.test/custom/d1.webp"
          alt=":deco-open:"
          decorative
          onOpen={onOpen}
          testID="deco-open"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/d2.webp"
          alt=":deco-lp:"
          decorative
          onLongPress={onLongPress}
          testID="deco-lp"
        />
        <EmojiImage src={undefined} alt=":deco-missing:" decorative testID="deco-missing" />
        <EmojiImage
          src="https://cdn.example.test/custom/err.webp"
          alt=":deco-err:"
          decorative
          testID="deco-err"
        />
        <EmojiAlt alt=":plain-alt:" testID="plain-alt" />
        <EmojiAlt alt=":hidden-alt:" decorative testID="hidden-alt" />
      </div>,
    );

    const decoOpen = screen.getByTestId("deco-open");
    expect(decoOpen.getAttribute("aria-label")).toBe(":deco-open:");
    expect(decoOpen.getAttribute("aria-hidden")).toBeNull();
    expect(decoOpen.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(decoOpen.querySelector("img")?.getAttribute("aria-hidden")).toBe("true");

    const decoLp = screen.getByTestId("deco-lp");
    expect(decoLp.getAttribute("aria-label")).toBe(":deco-lp:");
    expect(decoLp.getAttribute("aria-hidden")).toBeNull();
    expect(decoLp.getAttribute("role")).toBe("img");
    expect(decoLp.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(decoLp.querySelector("img")?.getAttribute("aria-hidden")).toBe("true");

    expect(screen.getByTestId("deco-missing").getAttribute("aria-hidden")).toBe("true");
    fireEvent.error(screen.getByTestId("deco-err").querySelector("img")!);
    expect(screen.getByTestId("deco-err").dataset["slot"]).toBe("emoji-alt");
    expect(screen.getByTestId("deco-err").getAttribute("aria-hidden")).toBe("true");

    expect(screen.getByTestId("plain-alt").getAttribute("aria-hidden")).toBeNull();
    expect(screen.getByTestId("hidden-alt").getAttribute("aria-hidden")).toBe("true");
  });

  it("clamps frozen canvas bitmaps to at least 1px and uses rendered bounds for extreme ratios and stickers", () => {
    const { drawImage } = stubCanvas2d();
    const onLoadWide = vi.fn();
    const onLoadTall = vi.fn();
    const onLoadMedia = vi.fn();
    const onLoadSticker = vi.fn();

    renderWithUi(
      <div>
        <EmojiImage
          src="https://cdn.example.test/custom/wide.gif"
          alt=":wide:"
          size="2xl"
          animate={false}
          onLoad={onLoadWide}
          testID="wide-unmeasured"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/tall.gif"
          alt=":tall:"
          size="2xl"
          animate={false}
          onLoad={onLoadTall}
          testID="tall-unmeasured"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/wide-box.gif"
          alt=":wide-box:"
          size="2xl"
          animate={false}
          onLoad={onLoadMedia}
          testID="wide-measured"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/sticker.gif"
          alt=":sticker:"
          size="2xl"
          className="size-40"
          animate={false}
          onLoad={onLoadSticker}
          testID="sticker-measured"
        />
      </div>,
    );

    const wideHost = screen.getByTestId("wide-unmeasured");
    const wideImg = wideHost.querySelector("img")!;
    setNaturalSize(wideImg, 1600, 10);
    fireEvent.load(wideImg);
    expect(onLoadWide).toHaveBeenCalledTimes(1);
    expect(wideImg.className).toContain("hidden");
    const wideCanvas = wideHost.querySelector("canvas");
    expect(wideCanvas).not.toBeNull();
    expect(wideCanvas!.width).toBe(64);
    expect(wideCanvas!.height).toBe(1);

    const tallHost = screen.getByTestId("tall-unmeasured");
    const tallImg = tallHost.querySelector("img")!;
    setNaturalSize(tallImg, 10, 1600);
    fireEvent.load(tallImg);
    expect(onLoadTall).toHaveBeenCalledTimes(1);
    expect(tallImg.className).toContain("hidden");
    const tallCanvas = tallHost.querySelector("canvas");
    expect(tallCanvas).not.toBeNull();
    expect(tallCanvas!.width).toBe(1);
    expect(tallCanvas!.height).toBe(64);

    const mediaHost = screen.getByTestId("wide-measured");
    mockHostRect(mediaHost, 320, 80);
    const mediaImg = mediaHost.querySelector("img")!;
    setNaturalSize(mediaImg, 1600, 10);
    fireEvent.load(mediaImg);
    expect(onLoadMedia).toHaveBeenCalledTimes(1);
    const mediaCanvas = mediaHost.querySelector("canvas");
    expect(mediaCanvas).not.toBeNull();
    expect(mediaCanvas!.width).toBe(320);
    expect(mediaCanvas!.height).toBe(2);

    const stickerHost = screen.getByTestId("sticker-measured");
    mockHostRect(stickerHost, 160, 160);
    const stickerImg = stickerHost.querySelector("img")!;
    setNaturalSize(stickerImg, 160, 160);
    fireEvent.load(stickerImg);
    expect(onLoadSticker).toHaveBeenCalledTimes(1);
    const stickerCanvas = stickerHost.querySelector("canvas");
    expect(stickerCanvas).not.toBeNull();
    expect(stickerCanvas!.width).toBe(160);
    expect(stickerCanvas!.height).toBe(160);
    expect(drawImage).toHaveBeenCalledWith(wideImg, 0, 0, 64, 1);
    expect(drawImage).toHaveBeenCalledWith(tallImg, 0, 0, 1, 64);
    expect(drawImage).toHaveBeenCalledWith(mediaImg, 0, 0, 320, 2);
    expect(drawImage).toHaveBeenCalledWith(stickerImg, 0, 0, 160, 160);
  });

  it("freezes extreme aspect ratios cleanly on live playing-to-paused transition with one onLoad each", () => {
    const { drawImage } = stubCanvas2d();
    const onLoadWide = vi.fn();
    const onLoadTall = vi.fn();

    renderWithUi(
      <div>
        <EmojiImage
          src="https://cdn.example.test/custom/live-wide.gif"
          alt=":live-wide:"
          size="2xl"
          animate
          onLoad={onLoadWide}
          testID="live-wide"
        />
        <EmojiImage
          src="https://cdn.example.test/custom/live-tall.gif"
          alt=":live-tall:"
          size="2xl"
          animate
          onLoad={onLoadTall}
          testID="live-tall"
        />
      </div>,
    );

    const wideHost = screen.getByTestId("live-wide");
    mockHostRect(wideHost, 320, 80);
    const wideImg = wideHost.querySelector("img")!;
    setNaturalSize(wideImg, 1600, 10);
    fireEvent.load(wideImg);

    const tallHost = screen.getByTestId("live-tall");
    const tallImg = tallHost.querySelector("img")!;
    setNaturalSize(tallImg, 10, 1600);
    fireEvent.load(tallImg);

    expect(wideHost.dataset["animated"]).toBe("true");
    expect(tallHost.dataset["animated"]).toBe("true");
    expect(wideHost.querySelector("canvas")).toBeNull();
    expect(tallHost.querySelector("canvas")).toBeNull();
    expect(onLoadWide).toHaveBeenCalledTimes(1);
    expect(onLoadTall).toHaveBeenCalledTimes(1);
    expect(drawImage).toHaveBeenCalledTimes(0);

    act(() => {
      setReducedMotion(true);
    });

    expect(wideHost.dataset["still"]).toBe("true");
    expect(wideImg.className).toContain("hidden");
    expect(wideHost.querySelector("canvas")?.width).toBe(320);
    expect(wideHost.querySelector("canvas")?.height).toBe(2);

    expect(tallHost.dataset["still"]).toBe("true");
    expect(tallImg.className).toContain("hidden");
    expect(tallHost.querySelector("canvas")?.width).toBe(1);
    expect(tallHost.querySelector("canvas")?.height).toBe(64);

    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(onLoadWide).toHaveBeenCalledTimes(1);
    expect(onLoadTall).toHaveBeenCalledTimes(1);
  });

  it("preserves PressableSurface click ownership for onLongPress-only EmojiImage with secondary keyboard keys", () => {
    const nav = makeNavigation();
    const onCardMenu = vi.fn();
    const onStickerMenu = vi.fn();

    renderWithUi(
      <NavigationContext value={nav}>
        <PressableSurface href="/notes/1" onLongPress={onCardMenu} testID="card-surface">
          <EmojiImage
            src="https://cdn.example.test/custom/sticker.webp"
            alt=":sticker:"
            onLongPress={onStickerMenu}
            testID="surface-sticker"
          />
        </PressableSurface>
      </NavigationContext>,
    );

    const sticker = screen.getByTestId("surface-sticker");
    expect(sticker.tagName).not.toBe("BUTTON");
    expect(sticker.getAttribute("role")).toBe("img");
    expect(sticker.getAttribute("aria-label")).toBe(":sticker:");
    expect(sticker.tabIndex).toBe(0);

    fireEvent.click(sticker);
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith("/notes/1");
    expect(onStickerMenu).not.toHaveBeenCalled();
    expect(onCardMenu).not.toHaveBeenCalled();

    const contextPrevented = !fireEvent.contextMenu(sticker);
    expect(contextPrevented).toBe(true);
    expect(onStickerMenu).toHaveBeenCalledTimes(1);
    expect(onCardMenu).not.toHaveBeenCalled();

    sticker.focus();
    const shiftF10Prevented = !fireEvent.keyDown(sticker, { key: "F10", shiftKey: true });
    expect(shiftF10Prevented).toBe(true);
    expect(onStickerMenu).toHaveBeenCalledTimes(2);
    expect(onCardMenu).not.toHaveBeenCalled();

    const menuKeyPrevented = !fireEvent.keyDown(sticker, { key: "ContextMenu" });
    expect(menuKeyPrevented).toBe(true);
    expect(onStickerMenu).toHaveBeenCalledTimes(3);
    expect(onCardMenu).not.toHaveBeenCalled();

    fireEvent.keyDown(sticker, { key: "Enter" });
    fireEvent.keyDown(sticker, { key: " " });
    expect(onStickerMenu).toHaveBeenCalledTimes(3);
  });

  it("redraws replacement canvas and rebinds ResizeObserver when paused EmojiImage swaps span to button", () => {
    const activeObserved = new Set<Element>();
    const disconnected: Element[] = [];
    const callbacks = new Set<ResizeObserverCallback>();
    class TrackingResizeObserver implements ResizeObserver {
      private readonly cb: ResizeObserverCallback;
      private readonly targets: Element[] = [];
      constructor(callback: ResizeObserverCallback) {
        this.cb = callback;
        callbacks.add(callback);
      }
      observe(target: Element): void {
        this.targets.push(target);
        activeObserved.add(target);
      }
      unobserve(target: Element): void {
        activeObserved.delete(target);
      }
      disconnect(): void {
        for (const target of this.targets) {
          activeObserved.delete(target);
          disconnected.push(target);
        }
        callbacks.delete(this.cb);
      }
    }
    vi.stubGlobal("ResizeObserver", TrackingResizeObserver);
    const { drawImage } = stubCanvas2d();

    try {
      const { rerender } = renderWithUi(
        <EmojiImage
          src="https://cdn.example.test/custom/same.gif"
          alt=":same:"
          size="lg"
          animate={false}
          testID="swap-host"
        />,
      );

      const initialHost = screen.getByTestId("swap-host");
      expect(initialHost.tagName).toBe("SPAN");
      expect(activeObserved.has(initialHost)).toBe(true);
      const initialImg = initialHost.querySelector("img")!;
      setNaturalSize(initialImg, 64, 64);
      fireEvent.load(initialImg);
      expect(drawImage).toHaveBeenCalledTimes(1);

      rerender(
        <UiProvider strings={testStrings}>
          <EmojiImage
            src="https://cdn.example.test/custom/same.gif"
            alt=":same:"
            size="lg"
            animate={false}
            onOpen={vi.fn()}
            testID="swap-host"
          />
        </UiProvider>,
      );

      const nextHost = screen.getByTestId("swap-host");
      expect(nextHost.tagName).toBe("BUTTON");
      expect(disconnected).toContain(initialHost);
      expect(activeObserved.has(nextHost)).toBe(true);

      const replacementImg = nextHost.querySelector("img")!;
      setNaturalSize(replacementImg, 64, 64);
      fireEvent.load(replacementImg);
      expect(drawImage).toHaveBeenCalledTimes(2);

      mockHostRect(nextHost, 120, 120);
      act(() => {
        for (const cb of callbacks) {
          cb([], {} as ResizeObserver);
        }
      });

      const replacementCanvas = nextHost.querySelector("canvas");
      expect(replacementCanvas).not.toBeNull();
      expect(replacementCanvas!.width).toBe(120);
      expect(replacementCanvas!.height).toBe(120);
      expect(drawImage).toHaveBeenCalledTimes(3);
      expect(drawImage).toHaveBeenLastCalledWith(replacementImg, 0, 0, 120, 120);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("excludes onLongPress-only EmojiImage from PressableSurface touch-hold timer while preserving quick tap", () => {
    vi.useFakeTimers();
    const nav = makeNavigation();
    const onCardMenu = vi.fn();
    const onStickerMenu = vi.fn();

    try {
      renderWithUi(
        <NavigationContext value={nav}>
          <PressableSurface href="/notes/1" onLongPress={onCardMenu} testID="card-surface">
            <EmojiImage
              src="https://cdn.example.test/custom/sticker.webp"
              alt=":sticker:"
              onLongPress={onStickerMenu}
              testID="surface-sticker"
            />
          </PressableSurface>
        </NavigationContext>,
      );

      const sticker = screen.getByTestId("surface-sticker");
      const card = screen.getByTestId("card-surface");

      fireEvent.pointerDown(sticker, { pointerType: "touch", clientX: 20, clientY: 20 });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      fireEvent.contextMenu(sticker);
      expect(onStickerMenu).toHaveBeenCalledTimes(1);
      expect(onCardMenu).toHaveBeenCalledTimes(0);

      fireEvent.pointerDown(sticker, { pointerType: "touch", clientX: 20, clientY: 20 });
      fireEvent.pointerUp(sticker, { pointerType: "touch", clientX: 20, clientY: 20 });
      fireEvent.click(sticker);
      expect(nav.push).toHaveBeenCalledTimes(1);
      expect(nav.push).toHaveBeenCalledWith("/notes/1");
      expect(onStickerMenu).toHaveBeenCalledTimes(1);
      expect(onCardMenu).toHaveBeenCalledTimes(0);

      fireEvent.pointerDown(card, { pointerType: "touch", clientX: 5, clientY: 5 });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(onCardMenu).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("releases Unicode animated slots after durationMs so a seventh emoji plays and expires", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    expect(durationMs).toBeGreaterThan(0);

    vi.useFakeTimers();
    try {
      const ids = Array.from({ length: 7 }, (_, i) => i);
      renderWithUi(
        <div>
          {ids.map((i) => (
            <Emoji key={i} glyph="😀" animate alt={`Slot ${i}`} testID={`dur-slot-${i}`} />
          ))}
        </div>,
        sampleAssets,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      const initialAnimated = ids.filter(
        (i) => screen.getByTestId(`dur-slot-${i}`).dataset["animated"] === "true",
      );
      const initialWaiting = ids.filter(
        (i) => screen.getByTestId(`dur-slot-${i}`).dataset["still"] === "true",
      );
      expect(initialAnimated).toHaveLength(6);
      expect(initialWaiting).toHaveLength(1);
      for (const i of initialAnimated) {
        expect(
          screen.getByTestId(`dur-slot-${i}`).querySelector("img")?.getAttribute("src"),
        ).toContain("/anim/");
      }
      const waitingId = initialWaiting[0]!;
      expect(
        screen.getByTestId(`dur-slot-${waitingId}`).querySelector("img")?.getAttribute("src"),
      ).toContain("/still/");

      for (const i of initialAnimated) {
        fireEvent.load(screen.getByTestId(`dur-slot-${i}`).querySelector("img")!);
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      for (const i of initialAnimated) {
        expect(screen.getByTestId(`dur-slot-${i}`).dataset["still"]).toBe("true");
        expect(
          screen.getByTestId(`dur-slot-${i}`).querySelector("img")?.getAttribute("src"),
        ).toContain("/still/");
      }
      expect(screen.getByTestId(`dur-slot-${waitingId}`).dataset["animated"]).toBe("true");
      expect(
        screen.getByTestId(`dur-slot-${waitingId}`).querySelector("img")?.getAttribute("src"),
      ).toContain("/anim/");

      fireEvent.load(screen.getByTestId(`dur-slot-${waitingId}`).querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(screen.getByTestId(`dur-slot-${waitingId}`).dataset["still"]).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("replays expired and mid-play animated Unicode emoji on click without nesting a button", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const nav = makeNavigation();

    vi.useFakeTimers();
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(
        new Response(new Uint8Array([82, 73, 70, 70]), {
          status: 200,
          headers: { "content-type": "image/webp" },
        }),
      ),
    );
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    const createUrlSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      const next = `blob:replay-unit-${createdUrls.length + 1}`;
      createdUrls.push(next);
      return next;
    });
    const revokeUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
      revokedUrls.push(url);
    });
    vi.stubGlobal("fetch", fetchSpy);
    try {
      const replayAssets: EmojiAssets = {
        still: (sha256) => `https://replay-unit.example.test/still/${sha256}.webp`,
        animated: (sha256) => `https://replay-unit.example.test/anim/${sha256}.webp`,
      };
      renderWithUi(
        <NavigationContext value={nav}>
          <PressableSurface href="/notes/1" testID="replay-surface">
            <Emoji glyph="😀" animate alt="Replayable" testID="replay-emoji" />
          </PressableSurface>
          <Emoji glyph="😀" animate decorative testID="deco-replay" />
        </NavigationContext>,
        replayAssets,
      );

      const emoji = screen.getByTestId("replay-emoji");
      const deco = screen.getByTestId("deco-replay");
      expect(emoji.tagName).toBe("SPAN");
      expect(emoji.querySelector("button")).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      expect(emoji.dataset["animated"]).toBe("true");
      expect(deco.dataset["animated"]).toBe("true");
      expect(fetchSpy).toHaveBeenCalledTimes(0);
      fireEvent.load(emoji.querySelector("img")!);
      fireEvent.load(deco.querySelector("img")!);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(emoji.dataset["still"]).toBe("true");
      expect(deco.dataset["still"]).toBe("true");

      fireEvent.click(emoji);
      expect(nav.push).toHaveBeenCalledTimes(1);
      expect(nav.push).toHaveBeenCalledWith("/notes/1");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(emoji.dataset["animated"]).toBe("true");
      const firstImg = emoji.querySelector("img")!;
      expect(firstImg.getAttribute("src")).toBe("blob:replay-unit-1");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      fireEvent.load(firstImg);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(Math.floor(durationMs / 2));
      });
      expect(emoji.dataset["animated"]).toBe("true");

      fireEvent.click(emoji);
      expect(emoji.dataset["still"]).toBe("true");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(emoji.dataset["animated"]).toBe("true");
      const secondImg = emoji.querySelector("img")!;
      expect(secondImg.getAttribute("src")).toBe("blob:replay-unit-2");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(revokedUrls).toContain("blob:replay-unit-1");
      fireEvent.load(secondImg);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(Math.floor(durationMs / 2) + 50);
      });
      expect(emoji.dataset["animated"]).toBe("true");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(Math.ceil(durationMs / 2) + 50);
      });
      expect(emoji.dataset["still"]).toBe("true");
      expect(revokedUrls).toContain("blob:replay-unit-2");

      fireEvent.click(deco);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
      });
      expect(deco.dataset["still"]).toBe("true");
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("keeps replay on animated-only and failed-still glyph fallbacks while disabling failed animations", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const animOnlyAssets: EmojiAssets = {
      still: () => undefined,
      animated: (sha256) => `https://anim-only.example.test/anim/${sha256}.webp`,
    };

    vi.useFakeTimers();
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(
        new Response(new Uint8Array([82, 73, 70, 70]), {
          status: 200,
          headers: { "content-type": "image/webp" },
        }),
      ),
    );
    let urlCounter = 0;
    const createUrlSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      urlCounter += 1;
      return `blob:fallback-replay-${urlCounter}`;
    });
    const revokeUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockReturnValue(undefined);
    vi.stubGlobal("fetch", fetchSpy);
    try {
      const { unmount } = renderWithUi(
        <Emoji glyph="😀" animate alt="Anim only" testID="anim-only" />,
        animOnlyAssets,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const animOnly = screen.getByTestId("anim-only");
      expect(animOnly.dataset["animated"]).toBe("true");
      fireEvent.load(animOnly.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(animOnly.querySelector("img")).toBeNull();
      expect(animOnly.textContent).toBe("😀");

      fireEvent.click(animOnly);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(animOnly.dataset["animated"]).toBe("true");
      expect(animOnly.querySelector("img")?.getAttribute("src")).toBe("blob:fallback-replay-1");
      unmount();

      const failedStillAssets: EmojiAssets = {
        still: (sha256) => `https://failed-still.example.test/still/${sha256}.webp`,
        animated: (sha256) => `https://failed-still.example.test/anim/${sha256}.webp`,
      };
      renderWithUi(
        <Emoji glyph="😀" animate alt="Failed still" testID="failed-still" />,
        failedStillAssets,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const failedStill = screen.getByTestId("failed-still");
      fireEvent.load(failedStill.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      fireEvent.error(failedStill.querySelector("img")!);
      expect(failedStill.querySelector("img")).toBeNull();
      expect(failedStill.dataset["broken"]).toBe("true");

      fireEvent.click(failedStill);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(failedStill.dataset["animated"]).toBe("true");

      fireEvent.error(failedStill.querySelector("img")!);
      expect(failedStill.querySelector("img")).toBeNull();
      fireEvent.click(failedStill);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
      });
      expect(failedStill.querySelector("img")).toBeNull();
      expect(failedStill.dataset["still"]).toBe("true");
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("starts durationMs expiry on animated load and times out stalled loads", async () => {
    await loadEmojiResolution("🫀");
    const heartDurationMs = animatedDurationOf("🫀");
    expect(heartDurationMs).toBeLessThan(950);

    vi.useFakeTimers();
    try {
      const ids = Array.from({ length: 6 }, (_, i) => i);
      const { unmount } = renderWithUi(
        <Emoji glyph="🫀" animate alt="Slow heart" testID="slow-heart" />,
        sampleAssets,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const heart = screen.getByTestId("slow-heart");
      expect(heart.dataset["animated"]).toBe("true");

      // Load delay exceeds 546ms duration — slot must remain active until load fires.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(950);
      });
      expect(heart.dataset["animated"]).toBe("true");

      fireEvent.load(heart.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(heartDurationMs - 50);
      });
      expect(heart.dataset["animated"]).toBe("true");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(heart.dataset["still"]).toBe("true");
      unmount();

      // Stalled load never fires onLoad — slot releases after pending-load timeout.
      renderWithUi(
        <div>
          <Emoji glyph="🫀" animate alt="Stalled heart" testID="stalled-heart" />
          {ids.map((i) => (
            <Emoji key={i} glyph="😀" animate alt={`Waiter ${i}`} testID={`stall-w-${i}`} />
          ))}
        </div>,
        sampleAssets,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const stalled = screen.getByTestId("stalled-heart");
      expect(stalled.dataset["animated"]).toBe("true");
      expect(screen.getByTestId("stall-w-5").dataset["still"]).toBe("true");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(8100);
      });
      expect(stalled.dataset["still"]).toBe("true");
      expect(screen.getByTestId("stall-w-5").dataset["animated"]).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("caps simultaneous contention across six continuous EmojiImage and one deferred Emoji", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const ids = Array.from({ length: 6 }, (_, i) => i);

    vi.useFakeTimers();
    try {
      const { rerender } = renderWithUi(
        <div>
          <Emoji glyph="😀" animate alt="Deferred emoji" testID="contend-emoji" />
          {ids.map((i) => (
            <EmojiImage
              key={i}
              src={`https://cdn.example.test/custom/c-${i}.webp`}
              stillSrc={`https://cdn.example.test/custom/c-${i}-still.webp`}
              alt={`:c${i}:`}
              animate
              testID={`contend-img-${i}`}
            />
          ))}
        </div>,
        sampleAssets,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      expect(screen.getByTestId("contend-emoji").dataset["still"]).toBe("true");
      for (const i of ids) {
        expect(screen.getByTestId(`contend-img-${i}`).dataset["animated"]).toBe("true");
      }

      rerender(
        <UiProvider strings={testStrings}>
          <EmojiAssetsProvider value={sampleAssets}>
            <div>
              <Emoji glyph="😀" animate alt="Deferred emoji" testID="contend-emoji" />
              {ids.slice(1).map((i) => (
                <EmojiImage
                  key={i}
                  src={`https://cdn.example.test/custom/c-${i}.webp`}
                  stillSrc={`https://cdn.example.test/custom/c-${i}-still.webp`}
                  alt={`:c${i}:`}
                  animate
                  testID={`contend-img-${i}`}
                />
              ))}
            </div>
          </EmojiAssetsProvider>
        </UiProvider>,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const emoji = screen.getByTestId("contend-emoji");
      expect(emoji.dataset["animated"]).toBe("true");
      fireEvent.load(emoji.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(emoji.dataset["still"]).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("never calls fetch on initial animated mount and isolates explicit replays with cached blob URLs", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(
        new Response(new Uint8Array([82, 73, 70, 70]), {
          status: 200,
          headers: { "content-type": "image/webp" },
        }),
      ),
    );
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    const createUrlSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      const next = `blob:emoji-test-${createdUrls.length + 1}`;
      createdUrls.push(next);
      return next;
    });
    const revokeUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
      revokedUrls.push(url);
    });

    vi.stubGlobal("fetch", fetchSpy);
    vi.useFakeTimers();
    try {
      const blobAssets: EmojiAssets = {
        still: (sha256) => `https://blob-cache.example.test/still/${sha256}.webp`,
        animated: (sha256) => `https://blob-cache.example.test/anim/${sha256}.webp`,
      };
      const { unmount } = renderWithUi(
        <Emoji glyph="😀" animate alt="Blob replay" testID="blob-replay" />,
        blobAssets,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const emoji = screen.getByTestId("blob-replay");
      expect(emoji.dataset["animated"]).toBe("true");
      expect(fetchSpy).toHaveBeenCalledTimes(0);

      fireEvent.load(emoji.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(emoji.dataset["still"]).toBe("true");

      // First explicit replay fetches with force-cache and mounts blob: URL #1.
      fireEvent.click(emoji);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]?.[1]).toStrictEqual({ cache: "force-cache" });
      expect(emoji.querySelector("img")?.getAttribute("src")).toBe("blob:emoji-test-1");
      fireEvent.load(emoji.querySelector("img")!);

      // Second replay mid-play reuses cached Blob (0 extra fetch calls) and revokes URL #1.
      fireEvent.click(emoji);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(emoji.querySelector("img")?.getAttribute("src")).toBe("blob:emoji-test-2");
      expect(revokedUrls).toContain("blob:emoji-test-1");
      fireEvent.load(emoji.querySelector("img")!);

      // Expiry revokes URL #2 cleanly.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });
      expect(emoji.dataset["still"]).toBe("true");
      expect(revokedUrls).toContain("blob:emoji-test-2");
      unmount();
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("decodes data URL animated replays to blob URLs without calling fetch", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const dataAnimUrl =
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";
    const dataAssets: EmojiAssets = {
      still: () => "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=",
      animated: () => dataAnimUrl,
    };
    const fetchSpy = vi.fn();
    const createUrlSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:data-replay-1");
    const revokeUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockReturnValue(undefined);

    vi.stubGlobal("fetch", fetchSpy);
    vi.useFakeTimers();
    try {
      renderWithUi(<Emoji glyph="😀" animate alt="Data replay" testID="data-replay" />, dataAssets);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const emoji = screen.getByTestId("data-replay");
      fireEvent.load(emoji.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });

      fireEvent.click(emoji);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(fetchSpy).toHaveBeenCalledTimes(0);
      expect(emoji.querySelector("img")?.getAttribute("src")).toBe("blob:data-replay-1");
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("falls back to mounted src reset when replay fetch is CORS-blocked", async () => {
    await loadEmojiResolution("😀");
    const durationMs = animatedDurationOf("😀");
    const corsAssets: EmojiAssets = {
      still: (sha256) => `https://cors.example.test/still/${sha256}.webp`,
      animated: (sha256) => `https://cors.example.test/anim/${sha256}.webp`,
    };
    const fetchSpy = vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
    const removeAttrSpy = vi.spyOn(HTMLImageElement.prototype, "removeAttribute");

    vi.stubGlobal("fetch", fetchSpy);
    vi.useFakeTimers();
    try {
      renderWithUi(<Emoji glyph="😀" animate alt="CORS replay" testID="cors-replay" />, corsAssets);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const emoji = screen.getByTestId("cors-replay");
      fireEvent.load(emoji.querySelector("img")!);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(durationMs + 50);
      });

      fireEvent.click(emoji);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
        await Promise.resolve();
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(emoji.dataset["animated"]).toBe("true");
      expect(emoji.dataset["broken"]).toBeUndefined();
      expect(removeAttrSpy.mock.calls.filter(([name]) => name === "src")).toHaveLength(1);
      expect(emoji.querySelector("img")?.getAttribute("src")).toContain(
        "https://cors.example.test/anim/",
      );
    } finally {
      removeAttrSpy.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("ignores stale-generation notifyLoaded calls in useAnimated", async () => {
    let latest: ReturnType<typeof useAnimated> | undefined;
    function Probe({ replayNonce }: { readonly replayNonce: number }) {
      const state = useAnimated("stale-gen-probe", true, { durationMs: 500, replayNonce });
      latest = state;
      return <span data-testid="probe">{state.generation}</span>;
    }

    vi.useFakeTimers();
    try {
      const { rerender } = renderWithUi(<Probe replayNonce={0} />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      const gen1 = latest!.generation;
      const notifyGen1 = latest!.notifyLoaded;
      expect(gen1).toBeGreaterThan(0);

      rerender(
        <UiProvider strings={testStrings}>
          <Probe replayNonce={1} />
        </UiProvider>,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(40);
      });
      const gen2 = latest!.generation;
      expect(gen2).toBeGreaterThan(gen1);

      // Passing gen1 must NOT start gen2's expiry timer.
      act(() => {
        notifyGen1(gen1);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });
      expect(latest!.playing).toBe(true);
      expect(latest!.generation).toBe(gen2);

      // Passing gen2 expires gen2 cleanly after 500 ms.
      act(() => {
        latest!.notifyLoaded(gen2);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(550);
      });
      expect(latest!.playing).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
