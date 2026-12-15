import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { testMedia } from "../testing/brands";
import { Image } from "./image";

jest.mock("expo-image", () => {
  const React = jest.requireActual<{
    createElement: (type: unknown, props: unknown) => unknown;
  }>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  const Image = (props: Record<string, unknown>): unknown =>
    React.createElement(View, { ...props, testID: props["testID"] ?? "expo-image" });
  return { __esModule: true, Image };
});

jest.mock("uniwind", () => ({
  withUniwind: (component: unknown) => component,
}));

describe("Image (native)", () => {
  it("maps props to expo-image", async () => {
    await render(
      <Image
        src={testMedia("https://x.test/p.png")}
        alt="p"
        placeholder={{ thumbhash: "AAAA" }}
        contentFit="contain"
        priority="high"
      />,
    );
    const img = screen.getByTestId("expo-image", { includeHiddenElements: true });
    expect(img.props["source"]).toStrictEqual({ uri: "https://x.test/p.png" });
    expect(img.props["placeholder"]).toStrictEqual({ thumbhash: "AAAA" });
    expect(img.props["placeholderContentFit"]).toBe("contain");
    expect(img.props["contentFit"]).toBe("contain");
    expect(img.props["cachePolicy"]).toBe("memory-disk");
    expect(img.props["transition"]).toBe(150);
    expect(img.props["priority"]).toBe("high");
    expect(img.props["alt"]).toBe("p");
  });

  it("maps blurhash placeholders", async () => {
    await render(
      <Image src={testMedia("https://x.test/p.png")} alt="p" placeholder={{ blurhash: "BBBB" }} />,
    );
    expect(
      screen.getByTestId("expo-image", { includeHiddenElements: true }).props["placeholder"],
    ).toStrictEqual({ blurhash: "BBBB" });
  });

  it("hides decorative images from accessibility", async () => {
    await render(<Image src={testMedia("https://x.test/p.png")} alt="" />);
    const img = screen.getByTestId("expo-image", { includeHiddenElements: true });
    expect(img.props["accessibilityElementsHidden"]).toBe(true);
    expect(img.props["importantForAccessibility"]).toBe("no");
  });

  it("calls onError without the event argument", async () => {
    const onError = jest.fn((): void => undefined);
    await render(<Image src={testMedia("https://x.test/p.png")} alt="p" onError={onError} />);
    const img = screen.getByTestId("expo-image", { includeHiddenElements: true });
    img.props["onError"]({ error: "boom" });
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("applies aspectRatio and maps the expo-image onLoad size", async () => {
    const onLoad = jest.fn((_size: { width: number; height: number }): void => undefined);
    await render(
      <Image src={testMedia("https://x.test/p.png")} alt="p" aspectRatio={1.5} onLoad={onLoad} />,
    );
    const img = screen.getByTestId("expo-image", { includeHiddenElements: true });
    expect(img.props["style"]).toStrictEqual({ aspectRatio: 1.5 });
    img.props["onLoad"]({ source: { width: 900, height: 600 } });
    expect(onLoad).toHaveBeenCalledWith({ width: 900, height: 600 });
  });
});
