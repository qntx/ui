import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, within } from "@testing-library/react-native";

import { ICON_DATA } from "../generated/icons.gen";
import { Icon } from "./icon";
import { iconNames } from "./icon-spec";
import type { IconSize } from "./icon.types";

jest.mock("react-native-svg", () => {
  const React = jest.requireActual<{
    createElement: (type: unknown, props: unknown) => unknown;
  }>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  const stub =
    (name: string) =>
    (props: Record<string, unknown>): unknown =>
      React.createElement(View, { ...props, testID: props["testID"] ?? `svg-${name}` });
  return {
    __esModule: true,
    default: stub("Svg"),
    Svg: stub("Svg"),
    Path: stub("Path"),
    Circle: stub("Circle"),
    Line: stub("Line"),
    Rect: stub("Rect"),
    Polyline: stub("Polyline"),
    Polygon: stub("Polygon"),
    Ellipse: stub("Ellipse"),
  };
});

// withUniwind is exercised in real builds; identity keeps props inspectable in tests.
jest.mock("uniwind", () => ({
  withUniwind: (component: unknown) => component,
}));

describe("Icon (native)", () => {
  it("renders every registry name", async () => {
    await render(
      <>
        {iconNames.map((name) => (
          <Icon key={name} name={name} testID={`icon-${name}`} />
        ))}
      </>,
    );
    expect(screen.getAllByTestId(/^icon-/, { includeHiddenElements: true })).toHaveLength(
      iconNames.length,
    );
  });

  it("is decorative by default", async () => {
    await render(<Icon name="home" testID="ic" />);
    const wrapper = screen.getByTestId("ic", { includeHiddenElements: true });
    expect(wrapper.props["accessibilityElementsHidden"]).toBe(true);
    expect(wrapper.props["importantForAccessibility"]).toBe("no");
  });

  it("exposes the label when given", async () => {
    await render(<Icon name="home" accessibilityLabel="Home" testID="ic" />);
    const wrapper = screen.getByTestId("ic", { includeHiddenElements: true });
    expect(wrapper.props["accessible"]).toBe(true);
    expect(wrapper.props["accessibilityLabel"]).toBe("Home");
    expect(wrapper.props["accessibilityRole"]).toBe("image");
  });

  it("maps contexts to point sizes", async () => {
    const cases: ReadonlyArray<[IconSize, number]> = [
      ["action", 20],
      ["nav", 26],
      ["header", 24],
      ["row", 22],
      ["display", 24],
      ["video", 24],
      ["inline", 16],
      ["hero", 40],
    ];
    await render(
      <>
        {cases.map(([size]) => (
          <Icon key={size} name="home" size={size} testID={`icon-${size}`} />
        ))}
      </>,
    );
    for (const [size, px] of cases) {
      const svg = within(
        screen.getByTestId(`icon-${size}`, { includeHiddenElements: true }),
      ).getByTestId("svg-Svg", { includeHiddenElements: true });
      expect(svg.props["width"]).toBe(px);
    }
  });

  it("computes strokeWidth from the context stroke", async () => {
    await render(<Icon name="reply" size="action" />);
    const [path] = screen.getAllByTestId("svg-Path", { includeHiddenElements: true });
    expect(Number(path?.props["strokeWidth"])).toBeCloseTo((1.6 * 24) / 20);
  });

  it("applies the context color and caller overrides", async () => {
    await render(
      <>
        <Icon name="reply" size="action" testID="default" />
        <Icon name="reply" size="action" className="text-danger" testID="override" />
      </>,
    );
    const colorOf = (testID: string): unknown =>
      within(screen.getByTestId(testID, { includeHiddenElements: true })).getByTestId("svg-Svg", {
        includeHiddenElements: true,
      }).props["colorClassName"];
    expect(colorOf("default")).toBe("text-icon-muted");
    expect(colorOf("override")).toBe("text-danger");
  });

  it("inks the active nav glyph", async () => {
    await render(<Icon name="notifications" size="nav" active />);
    expect(
      screen.getByTestId("svg-Svg", { includeHiddenElements: true }).props["colorClassName"],
    ).toBe("text-ink");
  });

  it("renders inactive icons as line and fill-activated icons solid", async () => {
    await render(
      <>
        <Icon name="home" testID="inactive" />
        <Icon name="home" active testID="active" />
      </>,
    );
    const inactive = within(
      screen.getByTestId("inactive", { includeHiddenElements: true }),
    ).getAllByTestId("svg-Path", { includeHiddenElements: true });
    const active = within(
      screen.getByTestId("active", { includeHiddenElements: true }),
    ).getAllByTestId("svg-Path", { includeHiddenElements: true });
    expect(inactive.map((p) => p.props["d"])).toStrictEqual(
      ICON_DATA.home.line.map(([, attrs]) => attrs["d"]),
    );
    expect(active.map((p) => p.props["d"])).toStrictEqual(
      ICON_DATA.home.fill?.map(([, attrs]) => attrs["d"]),
    );
    const svg = screen.getAllByTestId("svg-Svg", { includeHiddenElements: true });
    expect(svg[0]?.props["stroke"]).toBeUndefined();
  });

  it("explore active renders the fill glyph", async () => {
    await render(
      <>
        <Icon name="explore" testID="inactive" />
        <Icon name="explore" active testID="active" />
      </>,
    );
    const capitalized = (tag: string): string => tag[0]!.toUpperCase() + tag.slice(1);
    const nodeIds = (testID: string): unknown[] =>
      within(screen.getByTestId(testID, { includeHiddenElements: true }))
        .queryAllByTestId(/^svg-/, { includeHiddenElements: true })
        .map((element) => element.props["testID"])
        .filter((id) => id !== "svg-Svg");
    expect(nodeIds("inactive")).toStrictEqual(
      ICON_DATA.explore.line.map(([tag]) => `svg-${capitalized(tag)}`),
    );
    const { fill } = ICON_DATA.explore;
    expect(fill).toBeDefined();
    expect(nodeIds("active")).toStrictEqual(fill!.map(([tag]) => `svg-${capitalized(tag)}`));
    expect(fill).not.toStrictEqual(ICON_DATA.explore.line);
  });

  it("keeps same-activated icons on the line glyph without a stroke", async () => {
    await render(<Icon name="repost" active />);
    const svg = screen.getByTestId("svg-Svg", { includeHiddenElements: true });
    expect(svg.props["stroke"]).toBeUndefined();
    expect(svg.props["viewBox"]).toBe(ICON_DATA.repost.viewBox);
    const path = screen.getAllByTestId("svg-Path", { includeHiddenElements: true });
    expect(path[0]?.props["d"]).toBe(ICON_DATA.repost.line[0]?.[1]["d"]);
  });

  it("renders the dots icons as fills untouched by context stroke", async () => {
    await render(<Icon name="menu" size="action" />);
    const [path] = screen.getAllByTestId("svg-Path", { includeHiddenElements: true });
    expect(path?.props["stroke"]).toBeUndefined();
    expect(path?.props["strokeWidth"]).toBeUndefined();
    expect(path?.props["fill"]).toBe("currentColor");
  });

  it("forwards className through colorClassName", async () => {
    await render(<Icon name="home" className="text-ink" />);
    expect(
      screen.getByTestId("svg-Svg", { includeHiddenElements: true }).props["colorClassName"],
    ).toBe("text-ink");
  });

  it("does not mirror in LTR even with mirrorInRtl", async () => {
    await render(<Icon name="back" mirrorInRtl />);
    expect(
      screen.getByTestId("svg-Svg", { includeHiddenElements: true }).props["style"],
    ).toBeUndefined();
  });
});
