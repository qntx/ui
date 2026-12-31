import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { Audio } from "./audio";
import { ImageViewer } from "./image-viewer";
import { Video } from "./video";

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds: ReadonlyArray<number> = [];
  private readonly callback: IntersectionObserverCallback;
  private readonly elements = new Set<Element>();

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe = (target: Element): void => {
    this.elements.add(target);
  };
  unobserve = (target: Element): void => {
    this.elements.delete(target);
  };
  disconnect = (): void => {
    this.elements.clear();
  };
  takeRecords = (): IntersectionObserverEntry[] => [];

  has(target: Element): boolean {
    return this.elements.has(target);
  }

  trigger(target: Element, intersectionRatio: number, top = 0): void {
    this.callback(
      [
        {
          target,
          intersectionRatio,
          boundingClientRect: { top },
        } as unknown as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
}

let playSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function observerFor(container: Element): MockIntersectionObserver {
  const found = MockIntersectionObserver.instances.find((instance) => instance.has(container));
  if (found === undefined) {
    throw new Error("no observer for container");
  }
  return found;
}

describe("Video (web)", () => {
  const renderVideo = (
    props: Partial<Parameters<typeof Video>[0]> = {},
  ): { video: HTMLVideoElement; container: HTMLElement } => {
    render(<Video src={testMedia("https://example.com/v.webm")} testID="video" {...props} />);
    const video = screen.getByTestId("video") as unknown as HTMLVideoElement;
    const container = video.parentElement!;
    return { video, container };
  };

  it("reflects controls, poster, loop and muted autoplay attributes", () => {
    const { video } = renderVideo({
      poster: testMedia("https://example.com/p.png"),
      loop: true,
      autoplay: true,
      accessibilityLabel: "Demo video",
    });
    expect(video.hasAttribute("controls")).toBe(true);
    expect(video.getAttribute("poster")).toBe("https://example.com/p.png");
    expect(video.hasAttribute("loop")).toBe(true);
    expect(video.getAttribute("aria-label")).toBe("Demo video");
    // autoplay candidates start muted.
    expect(video.muted).toBe(true);
  });

  it("offers itself while visible and plays when it wins arbitration", async () => {
    const { video, container } = renderVideo({ autoplay: true });
    const observer = observerFor(container);
    observer.trigger(container, 0.8, 10);
    await Promise.resolve();
    expect(playSpy).toHaveBeenCalled();
    expect(video.muted).toBe(true);
  });

  it("the lower rank (topmost) autoplay candidate wins", async () => {
    render(
      <>
        <Video src={testMedia("https://example.com/a.webm")} autoplay testID="v-a" />
        <Video src={testMedia("https://example.com/b.webm")} autoplay testID="v-b" />
      </>,
    );
    const a = screen.getByTestId("v-a") as unknown as HTMLVideoElement;
    const b = screen.getByTestId("v-b") as unknown as HTMLVideoElement;
    observerFor(a.parentElement!).trigger(a.parentElement!, 1, 500);
    observerFor(b.parentElement!).trigger(b.parentElement!, 1, 100);
    await Promise.resolve();
    // a started as the only candidate; the topmost b then took over.
    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    expect(playSpy.mock.contexts).toContain(b);
    expect(pauseSpy.mock.contexts).toContain(a);
    expect(pauseSpy.mock.contexts).not.toContain(b);
  });

  it("withdraws when scrolled out of view", async () => {
    const { video, container } = renderVideo({ autoplay: true });
    const observer = observerFor(container);
    observer.trigger(container, 0.8, 10);
    await Promise.resolve();
    observer.trigger(container, 0.1, 900);
    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    expect(pauseSpy.mock.contexts).toContain(video);
  });

  it("user play claims the coordinator and unmutes", async () => {
    const { video } = renderVideo({ autoplay: true });
    const claimSpy = vi.spyOn(playback, "claim");
    fireEvent(video, new Event("play"));
    expect(claimSpy).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(video.muted).toBe(false);
  });

  it("a user pause releases the claim", () => {
    const { video } = renderVideo({ autoplay: true });
    const releaseSpy = vi.spyOn(playback, "release");
    fireEvent(video, new Event("play"));
    fireEvent(video, new Event("pause"));
    expect(releaseSpy).toHaveBeenCalled();
  });

  it("a coordinator pause on a non-playing video does not swallow the next user action", () => {
    const { video, container } = renderVideo({ autoplay: true });
    observerFor(container).trigger(container, 0.8, 10);
    // The coordinator pauses it while no play event ever fired (element never started).
    const other: PlaybackTarget = { play: () => {}, pause: () => {} };
    playback.claim(other);
    const claimSpy = vi.spyOn(playback, "claim");
    const releaseSpy = vi.spyOn(playback, "release");
    fireEvent(video, new Event("play"));
    expect(claimSpy).toHaveBeenCalledTimes(1);
    fireEvent(video, new Event("pause"));
    expect(releaseSpy).toHaveBeenCalledTimes(1);
    playback.release(other);
  });

  it("coordinator play then pause before playback starts still lets a user play claim", () => {
    const { video, container } = renderVideo({ autoplay: true });
    const observer = observerFor(container);
    observer.trigger(container, 0.8, 10); // coordinator play
    observer.trigger(container, 0.1, 900); // withdraw: coordinator pause before any play event
    const claimSpy = vi.spyOn(playback, "claim");
    fireEvent(video, new Event("play"));
    expect(claimSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps a coordinator-paused autoplay candidate in the pool", async () => {
    render(
      <>
        <Video src={testMedia("https://example.com/a.webm")} autoplay testID="v-a" />
        <Video src={testMedia("https://example.com/b.webm")} autoplay testID="v-b" />
      </>,
    );
    const a = screen.getByTestId("v-a") as unknown as HTMLVideoElement;
    const b = screen.getByTestId("v-b") as unknown as HTMLVideoElement;
    const observerA = observerFor(a.parentElement!);
    const observerB = observerFor(b.parentElement!);
    observerA.trigger(a.parentElement!, 1, 500); // a plays as the only candidate
    await Promise.resolve();
    observerB.trigger(b.parentElement!, 1, 100); // b outranks a; the coordinator pauses a
    const releaseSpy = vi.spyOn(playback, "release");
    fireEvent(a, new Event("pause")); // the coordinator pause event must not release a
    expect(releaseSpy).not.toHaveBeenCalled();
    observerB.trigger(b.parentElement!, 0, 900); // b leaves view
    await Promise.resolve();
    // a was still a candidate, so arbitration resumed it.
    expect(playSpy.mock.contexts.filter((context: unknown) => context === a)).toHaveLength(2);
  });

  it("withdraws and still honours a later user play when play() is rejected", async () => {
    playSpy.mockRejectedValueOnce(new DOMException("autoplay blocked", "NotAllowedError"));
    const { video, container } = renderVideo({ autoplay: true });
    const withdrawSpy = vi.spyOn(playback, "withdraw");
    observerFor(container).trigger(container, 0.8, 10);
    await vi.waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalled();
    });
    const claimSpy = vi.spyOn(playback, "claim");
    fireEvent(video, new Event("play"));
    expect(claimSpy).toHaveBeenCalledTimes(1);
  });

  it("re-arbitrates when autoplay toggles while visible", async () => {
    const view = render(<Video src={testMedia("https://example.com/v.webm")} testID="video" />);
    const video = screen.getByTestId("video") as unknown as HTMLVideoElement;
    const container = video.parentElement!;
    const observer = observerFor(container);
    observer.trigger(container, 0.8, 10);
    await Promise.resolve();
    expect(playSpy).not.toHaveBeenCalled();
    const withdrawSpy = vi.spyOn(playback, "withdraw");

    view.rerender(<Video src={testMedia("https://example.com/v.webm")} autoplay testID="video" />);
    observer.trigger(container, 0.8, 10);
    await Promise.resolve();
    expect(playSpy).toHaveBeenCalled();

    playSpy.mockClear();
    view.rerender(<Video src={testMedia("https://example.com/v.webm")} testID="video" />);
    expect(withdrawSpy).toHaveBeenCalled();
  });

  it("calls onError on media errors", () => {
    const onError = vi.fn();
    const { video } = renderVideo({ onError });
    fireEvent(video, new Event("error"));
    expect(onError).toHaveBeenCalledTimes(1);
  });

  const loadMetadata = (video: HTMLVideoElement, width: number, height: number): void => {
    Object.defineProperties(video, {
      videoWidth: { value: width, configurable: true },
      videoHeight: { value: height, configurable: true },
    });
    fireEvent(video, new Event("loadedmetadata"));
  };

  // The sizer child carries the ratio; the container only clips at maxHeight.
  const boxRatioOf = (container: HTMLElement): number =>
    Number(container.querySelector<HTMLElement>("[aria-hidden]")!.style.aspectRatio.split("/")[0]);

  it("starts at the 16:9 placeholder and switches to the loaded video size", () => {
    const { video, container } = renderVideo();
    expect(boxRatioOf(container)).toBeCloseTo(16 / 9);
    loadMetadata(video, 720, 1280);
    expect(boxRatioOf(container)).toBeCloseTo(720 / 1280);
  });

  it("keeps a declared aspectRatio over the measured size", () => {
    const { video, container } = renderVideo({ aspectRatio: 4 / 3 });
    loadMetadata(video, 720, 1280);
    expect(boxRatioOf(container)).toBeCloseTo(4 / 3);
  });

  it("caps the visible box at 510px tall via maxHeight", () => {
    const { video, container } = renderVideo();
    loadMetadata(video, 720, 1280);
    expect(container.style.maxHeight).toBe("510px");
    // The sizer keeps the intrinsic ratio — the clip, not the ratio, applies the cap.
    expect(boxRatioOf(container)).toBeCloseTo(720 / 1280);
  });
});

const renderAudio = (ui: ReactElement): ReturnType<typeof render> =>
  render(<UiProvider strings={testStrings}>{ui}</UiProvider>);

describe("Audio (web)", () => {
  it("claims on play and releases on pause and ended", () => {
    const claimSpy = vi.spyOn(playback, "claim");
    const releaseSpy = vi.spyOn(playback, "release");
    renderAudio(<Audio src={testMedia("https://example.com/a.ogg")} testID="audio" />);
    const audio = screen.getByTestId("audio-element") as unknown as HTMLAudioElement;
    fireEvent(audio, new Event("play"));
    expect(claimSpy).toHaveBeenCalledTimes(1);
    fireEvent(audio, new Event("pause"));
    expect(releaseSpy).toHaveBeenCalledTimes(1);
    fireEvent(audio, new Event("play"));
    fireEvent(audio, new Event("ended"));
    expect(releaseSpy).toHaveBeenCalledTimes(2);
  });

  it("shows a duration that was already loaded before mount", () => {
    // Cached metadata resolves before React attaches onDurationChange, so the event never
    // fires — the row must still leave `0:00 / 0:00`.
    vi.spyOn(HTMLMediaElement.prototype, "duration", "get").mockReturnValue(2.02);
    renderAudio(<Audio src={testMedia("https://example.com/a.ogg")} testID="audio" />);
    expect(screen.getByText("0:00 / 0:02")).toBeDefined();
  });

  it("renders controls and reports errors", () => {
    const onError = vi.fn();
    renderAudio(
      <Audio src={testMedia("https://example.com/a.ogg")} testID="audio" onError={onError} />,
    );
    const audio = screen.getByTestId("audio-element") as unknown as HTMLAudioElement;
    expect(screen.getByTestId("audio-toggle")).toBeDefined();
    fireEvent(audio, new Event("error"));
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe("ImageViewer (web)", () => {
  it("renders nothing while closed", () => {
    const { container } = render(
      <ImageViewer
        images={[{ src: testMedia("https://example.com/a.png"), alt: "a" }]}
        index={0}
        open={false}
        onClose={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});
