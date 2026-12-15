import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { SquircleView } from "./squircle-view";

describe("SquircleView (native)", () => {
  it("applies the continuous curve and merges the caller's style", async () => {
    await render(<SquircleView className="flex-1" style={{ borderRadius: 20 }} testID="sq" />);
    expect(screen.getByTestId("sq")).toHaveStyle({
      borderCurve: "continuous",
      borderRadius: 20,
    });
  });
});
