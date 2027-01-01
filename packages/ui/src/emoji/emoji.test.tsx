// @spec EMOJI-RENDER
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { ItemVisibilityContext } from "../media/item-visibility";
import { UiProvider } from "../provider/ui-provider";
import { Emoji, EmojiAlt, EmojiAssetsProvider, EmojiImage, EmojiText } from "./index";
import type { EmojiAssets } from "./index";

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
    renderWithUi(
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
      </div>,
      sampleAssets,
    );

    const broken = screen.getByTestId("broken-slot-emoji");
    await waitFor(() => {
      expect(broken.querySelector("img")?.getAttribute("src")).toContain("/anim/");
    });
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
    expect(decoLp.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(decoLp.querySelector("img")?.getAttribute("aria-hidden")).toBe("true");

    expect(screen.getByTestId("deco-missing").getAttribute("aria-hidden")).toBe("true");
    fireEvent.error(screen.getByTestId("deco-err").querySelector("img")!);
    expect(screen.getByTestId("deco-err").dataset["slot"]).toBe("emoji-alt");
    expect(screen.getByTestId("deco-err").getAttribute("aria-hidden")).toBe("true");

    expect(screen.getByTestId("plain-alt").getAttribute("aria-hidden")).toBeNull();
    expect(screen.getByTestId("hidden-alt").getAttribute("aria-hidden")).toBe("true");
  });
});
