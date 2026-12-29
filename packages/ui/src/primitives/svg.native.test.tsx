import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { Path, Rect, Svg } from "./svg";

jest.mock("react-native-svg", () => {
  const React = jest.requireActual<{
    createElement: (type: unknown, props: unknown) => unknown;
  }>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  const stub =
    (name: string) =>
    (props: Record<string, unknown>): unknown =>
      React.createElement(View, { ...props, testID: props["testID"] ?? `svg-${name}` });
  return { __esModule: true, Svg: stub("Svg"), Rect: stub("Rect"), Path: stub("Path") };
});

describe("Svg (native)", () => {
  it("renders shapes with props", async () => {
    await render(
      <Svg width={16} height={16} viewBox="0 0 16 16" testID="qr">
        <Rect width={16} height={16} fill="#fff" rx={2} />
        <Path d="M0 0h16" stroke="#000" strokeWidth={1} strokeLinejoin="round" fillRule="evenodd" />
      </Svg>,
    );
    const svg = screen.getByTestId("qr");
    expect(svg.props["viewBox"]).toBe("0 0 16 16");
    const rect = screen.getByTestId("svg-Rect");
    expect(rect.props["rx"]).toBe(2);
    const path = screen.getByTestId("svg-Path");
    expect(path.props["d"]).toBe("M0 0h16");
    expect(path.props["strokeLinejoin"]).toBe("round");
    expect(path.props["fillRule"]).toBe("evenodd");
  });

  it("exposes the label when given", async () => {
    await render(<Svg accessibilityLabel="Code" testID="qr" />);
    const svg = screen.getByTestId("qr");
    expect(svg.props["accessible"]).toBe(true);
    expect(svg.props["accessibilityLabel"]).toBe("Code");
  });

  it("maps rect position to the transform prop", async () => {
    await render(<Rect x={1} y={2} width={3} height={4} fill="currentColor" />);
    const rect = screen.getByTestId("svg-Rect");
    expect(rect.props["x"]).toBeUndefined();
    expect(rect.props["y"]).toBeUndefined();
    expect(rect.props["transform"]).toStrictEqual([{ translateX: 1 }, { translateY: 2 }]);
  });
});
