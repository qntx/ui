import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { Text } from "./text";
import { View } from "./view";
import type { LayoutEvent } from "./view.types";

describe("View (native)", () => {
  it("renders children", async () => {
    await render(
      <View testID="v">
        <Text>content</Text>
      </View>,
    );
    expect(screen.getByTestId("v")).toBeOnTheScreen();
  });

  it("maps semantic roles to accessibilityRole", async () => {
    await render(<View role="list" testID="v" />);
    expect(screen.getByRole("list")).toBeOnTheScreen();
  });

  it("maps accessibilityLabel for label queries", async () => {
    await render(<View accessibilityLabel="region" />);
    expect(screen.getByLabelText("region")).toBeOnTheScreen();
  });

  it("delivers onLayout events", async () => {
    let event: LayoutEvent | undefined;
    await render(
      <View
        onLayout={(e) => {
          event = e;
        }}
        testID="v"
      />,
    );
    await fireEvent(screen.getByTestId("v"), "layout", {
      nativeEvent: { layout: { x: 1, y: 2, width: 100, height: 50 } },
    });
    expect(event?.nativeEvent.layout).toStrictEqual({ x: 1, y: 2, width: 100, height: 50 });
  });
});
