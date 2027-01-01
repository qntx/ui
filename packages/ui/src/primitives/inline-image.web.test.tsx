import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testMedia } from "../testing/brands";
import { InlineImage } from "./inline-image";

let reducedMotion = false;
vi.mock("../hooks/use-reduced-motion", () => ({
  useReducedMotion: () => reducedMotion,
}));

describe("InlineImage (web)", () => {
  it("renders an inline image at line height", () => {
    render(
      <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="emoji" animate />,
    );
    const host = screen.getByTestId("emoji");
    const img = host.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://x.test/e.png");
    expect(host.style.height).toBe("1.25em");
    expect(host.getAttribute("aria-label")).toBe(":wave:");
  });

  it("draws the still frame to a canvas when not animating", () => {
    reducedMotion = true;
    const drawImage = vi.fn();
    try {
      render(<InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="emoji" />);
      const host = screen.getByTestId("emoji");
      const img = host.querySelector("img")!;
      const canvas = host.querySelector("canvas")!;
      expect(img.style.display).toBe("none");
      expect(canvas).not.toBeNull();
      Object.defineProperty(img, "naturalWidth", { value: 10 });
      Object.defineProperty(img, "naturalHeight", { value: 10 });
      canvas.getContext = vi.fn(
        () => ({ clearRect: vi.fn(), drawImage }) as unknown as CanvasRenderingContext2D,
      ) as unknown as HTMLCanvasElement["getContext"];
      fireEvent.load(img);
      expect(drawImage).toHaveBeenCalled();
      expect(canvas.width).toBeGreaterThan(0);
    } finally {
      reducedMotion = false;
    }
  });

  it("click and Enter/Space call onOpen and stop propagation", () => {
    const onOpen = vi.fn();
    const handleOuter = vi.fn();
    render(
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- only observing propagation, not interactivity
      <span onClick={handleOuter}>
        <InlineImage
          src={testMedia("https://x.test/e.png")}
          alt=":wave:"
          testID="emoji"
          onOpen={onOpen}
        />
      </span>,
    );
    const host = screen.getByTestId("emoji");
    expect(host.getAttribute("role")).toBe("button");
    expect(host.getAttribute("tabindex")).toBe("0");
    fireEvent.click(host);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(handleOuter).not.toHaveBeenCalled();
    fireEvent.keyDown(host, { key: "Enter" });
    fireEvent.keyDown(host, { key: " " });
    expect(onOpen).toHaveBeenCalledTimes(3);
  });

  it("renders the alt text when the image fails", () => {
    render(
      <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="emoji" animate />,
    );
    const host = screen.getByTestId("emoji");
    fireEvent.error(host.querySelector("img") as Element);
    expect(screen.getByTestId("emoji").textContent).toBe(":wave:");
  });

  it("redraws the canvas when src changes to a different image with the same dimensions", () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    try {
      const { rerender } = render(
        <InlineImage src={testMedia("https://x.test/a.png")} alt=":a:" testID="emoji" />,
      );
      const firstImg = screen.getByTestId("emoji").querySelector("img")!;
      Object.defineProperty(firstImg, "naturalWidth", { value: 32, configurable: true });
      Object.defineProperty(firstImg, "naturalHeight", { value: 32, configurable: true });
      fireEvent.load(firstImg);
      expect(drawImage).toHaveBeenCalledTimes(1);

      rerender(<InlineImage src={testMedia("https://x.test/b.png")} alt=":b:" testID="emoji" />);
      const secondImg = screen.getByTestId("emoji").querySelector("img")!;
      Object.defineProperty(secondImg, "naturalWidth", { value: 32, configurable: true });
      Object.defineProperty(secondImg, "naturalHeight", { value: 32, configurable: true });
      fireEvent.load(secondImg);
      expect(drawImage).toHaveBeenCalledTimes(2);
    } finally {
      vi.restoreAllMocks();
    }
  });
});
