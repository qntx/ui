import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { SafeArea } from "./safe-area";
import { Text } from "./text";

describe("SafeArea (native)", () => {
  it("renders children with edges", async () => {
    await render(
      <SafeArea testID="s" edges={["top", "bottom"]}>
        <Text>inside</Text>
      </SafeArea>,
    );
    expect(screen.getByTestId("s")).toBeOnTheScreen();
    expect(screen.getByText("inside")).toBeOnTheScreen();
  });
});
