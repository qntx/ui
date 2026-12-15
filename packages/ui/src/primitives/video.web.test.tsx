import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testMedia } from "../testing/brands";
import { Video } from "./video";

const SRC = testMedia("https://media.test/clip.mp4");

describe("Video (web)", () => {
  it("keeps native controls, contain fit and no open layer without onPress", () => {
    const view = render(<Video src={SRC} testID="clip" accessibilityLabel="Clip" />);
    const video = view.container.querySelector("video");
    expect(video?.hasAttribute("controls")).toBe(true);
    expect(video?.className).toContain("object-contain");
    expect(view.queryByTestId("clip-open")).toBeNull();
  });

  it("hides controls, fills the box with cover and opens the stream from the surface", () => {
    const onPress = vi.fn();
    const view = render(
      <Video src={SRC} testID="clip" accessibilityLabel="Clip" onPress={onPress} />,
    );
    const video = view.container.querySelector("video");
    expect(video?.hasAttribute("controls")).toBe(false);
    expect(video?.className).toContain("object-cover");
    const open = view.getByTestId("clip-open");
    fireEvent.click(open);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows the remaining-time badge once metadata reports a duration", () => {
    const view = render(
      <Video src={SRC} testID="clip" accessibilityLabel="Clip" onPress={() => undefined} />,
    );
    const video = view.container.querySelector("video")!;
    Object.defineProperty(video, "duration", { value: 95, configurable: true });
    Object.defineProperty(video, "currentTime", { value: 30, configurable: true });
    fireEvent.loadedMetadata(video);
    expect(view.getByTestId("clip-remaining").textContent).toBe("1:35");
    fireEvent.play(video);
    fireEvent.timeUpdate(video);
    expect(view.getByTestId("clip-remaining").textContent).toBe("1:05");
    fireEvent.pause(video);
    expect(view.getByTestId("clip-remaining").textContent).toBe("1:35");
  });
});
