import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { Sticky } from "./sticky";
import { Text } from "./text";

describe("Sticky (native)", () => {
  it("renders its children inside a plain pinned container", async () => {
    await render(
      <Sticky testID="s">
        <Text>content</Text>
      </Sticky>,
    );
    expect(screen.getByTestId("s")).toBeOnTheScreen();
    expect(screen.getByText("content")).toBeOnTheScreen();
  });
});
