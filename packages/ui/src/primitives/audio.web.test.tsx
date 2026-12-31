import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { Audio } from "./audio";

const renderAudio = (ui: ReactElement): ReturnType<typeof render> =>
  render(<UiProvider strings={testStrings}>{ui}</UiProvider>);

const SRC = testMedia("https://audio.test/clip.m4a");

const element = (container: HTMLElement): HTMLAudioElement => {
  const audio = container.querySelector("audio");
  if (audio === null) {
    throw new Error("no audio element");
  }
  return audio;
};

const duration = (audio: HTMLAudioElement, seconds: number): void => {
  Object.defineProperty(audio, "duration", { configurable: true, value: seconds });
  fireEvent(audio, new Event("durationchange"));
};

describe("Audio (web)", () => {
  it("renders custom controls over a hidden audio element", () => {
    const view = renderAudio(<Audio src={SRC} testID="player" className="extra" />);
    const audio = element(view.container);
    expect(audio.getAttribute("src")).toBe(SRC);
    expect(audio.getAttribute("controls")).toBeNull();
    expect(audio.hidden).toBe(true);
    expect(audio.dataset["testid"]).toBe("player-element");
    const row = screen.getByTestId("player");
    expect(row.className).toContain("flex-row");
    expect(row.className).toContain("extra");
    expect(screen.getByTestId("player-toggle")).toBeDefined();
    expect(screen.getByTestId("player-time").textContent).toBe("0:00 / 0:00");
  });

  it("toggles play and pause on the element through the button", () => {
    const view = renderAudio(<Audio src={SRC} testID="player" />);
    const audio = element(view.container);
    const play = vi.spyOn(audio, "play").mockResolvedValue();
    const pause = vi.spyOn(audio, "pause").mockImplementation(() => {});
    fireEvent.click(screen.getByTestId("player-toggle"));
    expect(play).toHaveBeenCalledTimes(1);
    // The port report flips the state: the button now pauses.
    fireEvent(audio, new Event("play"));
    fireEvent.click(screen.getByTestId("player-toggle"));
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it("shows the loaded duration and the scrubbed position", () => {
    const view = renderAudio(<Audio src={SRC} testID="player" />);
    const audio = element(view.container);
    duration(audio, 754);
    expect(screen.getByTestId("player-time").textContent).toBe("0:00 / 12:34");
  });

  it("seeks on commit and reflects timeupdate ticks", () => {
    const view = renderAudio(<Audio src={SRC} testID="player" />);
    const audio = element(view.container);
    duration(audio, 600);
    const seek = screen.getByTestId("player-seek").querySelector("input[type='range']")!;
    fireEvent.keyDown(seek, { key: "ArrowRight" });
    fireEvent.keyUp(seek, { key: "ArrowRight" });
    expect(audio.currentTime).toBe(0.5);
    audio.currentTime = 42;
    fireEvent(audio, new Event("timeupdate"));
    expect(screen.getByTestId("player-time").textContent).toBe("0:42 / 10:00");
  });

  it("pauses the previously playing audio when a new one claims playback", () => {
    const first = renderAudio(<Audio src={SRC} testID="a" />);
    const second = renderAudio(<Audio src={SRC} testID="b" />);
    const a = element(first.container);
    const b = element(second.container);
    const pauseA = vi.spyOn(a, "pause").mockImplementation(() => {});
    const pauseB = vi.spyOn(b, "pause").mockImplementation(() => {});

    fireEvent(a, new Event("play"));
    expect(pauseA).not.toHaveBeenCalled();

    fireEvent(b, new Event("play"));
    // Exclusive playback: claiming B pauses the claimed A through the coordinator.
    expect(pauseA).toHaveBeenCalledTimes(1);
    expect(pauseB).not.toHaveBeenCalled();

    fireEvent(b, new Event("ended"));
    expect(pauseB).not.toHaveBeenCalled();
  });

  it("releases its claim on pause and leaves the coordinator clean on unmount", () => {
    const first = renderAudio(<Audio src={SRC} />);
    const second = renderAudio(<Audio src={SRC} />);
    const a = element(first.container);
    const b = element(second.container);
    vi.spyOn(b, "pause").mockImplementation(() => {});

    fireEvent(a, new Event("play"));
    fireEvent(a, new Event("pause"));

    // A released its claim, so B claiming now has no one to pause.
    fireEvent(b, new Event("play"));
    first.unmount();
    second.unmount();

    // Both unmounts released: a fresh claimant finds an idle coordinator.
    const rival = renderAudio(<Audio src={SRC} />);
    const c = element(rival.container);
    const pauseC = vi.spyOn(c, "pause").mockImplementation(() => {});
    fireEvent(c, new Event("play"));
    expect(pauseC).not.toHaveBeenCalled();
  });

  it("forwards the error event to onError", () => {
    const onError = vi.fn();
    const view = renderAudio(<Audio src={SRC} onError={onError} />);
    fireEvent(element(view.container), new Event("error"));
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
