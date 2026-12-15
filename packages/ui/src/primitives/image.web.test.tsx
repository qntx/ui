import { fireEvent, render, screen } from "@testing-library/react";
import { rgbaToThumbHash } from "thumbhash";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { testMedia } from "../testing/brands";
import { Image } from "./image";

function makeThumbhash(): string {
  const bytes = rgbaToThumbHash(
    2,
    2,
    [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 255],
  );
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCodePoint(byte);
  }
  return btoa(binary);
}

describe("Image (web)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the decoded thumbhash placeholder until the image loads", () => {
    const { container } = render(
      <Image
        src={testMedia("https://x.test/p.png")}
        alt="p"
        placeholder={{ thumbhash: makeThumbhash() }}
      />,
    );
    const wrapper = container.querySelector("span")!;
    expect(wrapper.style.backgroundImage).toContain("data:image/png;base64,");
    fireEvent.load(screen.getByRole("img"));
    expect(wrapper.style.backgroundImage).toBe("");
  });

  it("shows the decoded blurhash placeholder until the image loads", () => {
    // "LEHV6nWB2yk8pyo0adR*.7kCMdnj" is the canonical blurhash sample.
    const { container } = render(
      <Image
        src={testMedia("https://x.test/p.png")}
        alt="p"
        placeholder={{ blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj" }}
      />,
    );
    const wrapper = container.querySelector("span")!;
    expect(wrapper.style.backgroundImage).toContain("data:image/png;base64,");
    fireEvent.load(screen.getByRole("img"));
    expect(wrapper.style.backgroundImage).toBe("");
  });

  it("maps priority to loading and fetchpriority", () => {
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" priority="high" />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(img.getAttribute("decoding")).toBe("async");
  });

  it("defaults to lazy loading and supports decorative alt", () => {
    render(<Image src={testMedia("https://x.test/p.png")} alt="" />);
    const img = screen.getByRole("presentation");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("calls onError when the image fails", () => {
    // Simulate an in-flight load; jsdom reports complete=true immediately.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    const onError = vi.fn();
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" onError={onError} />);
    fireEvent.error(screen.getByRole("img"));
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("drops the placeholder when the image is already complete", () => {
    // A cached image can finish before React attaches onLoad; reconcile via
    // img.complete so the placeholder does not linger.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(32);
    const { container } = render(
      <Image
        src={testMedia("https://x.test/p.png")}
        alt="p"
        placeholder={{ thumbhash: makeThumbhash() }}
      />,
    );
    const wrapper = container.querySelector("span")!;
    expect(wrapper.style.backgroundImage).toBe("");
  });

  it("reports an already-failed image to onError", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    const onError = vi.fn();
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" onError={onError} />);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("fires onError once when reconciliation and the element event race", () => {
    // The complete-check settles the src in the layout effect; a stray error event
    // for the same src must not report the failure twice.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    const onError = vi.fn();
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" onError={onError} />);
    fireEvent.error(screen.getByRole("img"));
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("fires onLoad once when reconciliation and the element event race", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(640);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(320);
    const onLoad = vi.fn();
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" onLoad={onLoad} />);
    fireEvent.load(screen.getByRole("img"));
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it("applies aspectRatio to the wrapper and reports natural size on load", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    const onLoad = vi.fn();
    const { container } = render(
      <Image src={testMedia("https://x.test/p.png")} alt="p" aspectRatio={2} onLoad={onLoad} />,
    );
    const wrapper = container.querySelector("span")!;
    expect(wrapper.style.aspectRatio).toBe("2 / 1");
    const img = screen.getByRole("img");
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(640);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(320);
    fireEvent.load(img);
    expect(onLoad).toHaveBeenCalledWith({ width: 640, height: 320 });
  });

  it("reports natural size for an already-complete image", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(450);
    const onLoad = vi.fn();
    render(<Image src={testMedia("https://x.test/p.png")} alt="p" onLoad={onLoad} />);
    expect(onLoad).toHaveBeenCalledWith({ width: 800, height: 450 });
  });
});
