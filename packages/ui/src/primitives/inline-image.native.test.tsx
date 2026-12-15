import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { testMedia } from "../testing/brands";
import { InlineImage } from "./inline-image";

let mockReducedMotion = false;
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

jest.mock("../hooks/use-reduced-motion", () => ({
  useReducedMotion: () => mockReducedMotion,
}));

describe("InlineImage (native)", () => {
  it("renders an expo-image nested inside Text", async () => {
    await render(
      <Text>
        hi <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="emoji" />
      </Text>,
    );
    const img = screen.getByTestId("emoji");
    expect(img.props["source"]).toStrictEqual({ uri: "https://x.test/e.png" });
    expect(img.props["accessibilityLabel"]).toBe(":wave:");
    expect(img.props["style"]).toStrictEqual({ width: 20, height: 20 });
    // The image is a descendant of the wrapping Text so RN lays it out inline.
    expect(img.parent?.type).toBe("Text");
  });

  it("autoplays only while animating and motion is allowed", async () => {
    await render(
      <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="a" animate />,
    );
    expect(screen.getByTestId("a").props["autoplay"]).toBe(true);
    await render(<InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="b" />);
    expect(screen.getByTestId("b").props["autoplay"]).toBe(false);
    mockReducedMotion = true;
    await render(
      <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="c" animate />,
    );
    expect(screen.getByTestId("c").props["autoplay"]).toBe(false);
    mockReducedMotion = false;
  });

  it("long-press fires onOpen with button semantics", async () => {
    const onOpen = jest.fn();
    await render(
      <Text>
        <InlineImage
          src={testMedia("https://x.test/e.png")}
          alt=":wave:"
          testID="emoji"
          onOpen={onOpen}
        />
      </Text>,
    );
    const img = screen.getByTestId("emoji");
    const wrap = img.parent;
    expect(wrap?.props["accessibilityRole"]).toBe("button");
    await fireEvent(wrap as never, "onLongPress");
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("renders the alt text when the image fails", async () => {
    await render(
      <Text>
        x <InlineImage src={testMedia("https://x.test/e.png")} alt=":wave:" testID="emoji" />
      </Text>,
    );
    const img = screen.getByTestId("emoji");
    await fireEvent(img, "onError");
    expect(screen.queryByTestId("emoji")).toBeNull();
    expect(screen.getByText(":wave:")).toBeDefined();
  });
});
