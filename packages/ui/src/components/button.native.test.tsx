import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";

import { Button } from "./button";
import type { ButtonSize } from "./button";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

const SIZES: ReadonlyArray<ButtonSize> = ["sm", "md", "lg", "xl", "2xl"];
const FIXED_HEIGHT = /(^|\s)h-(\d|\[)/;

afterEach(async () => {
  await cleanup();
});

describe("Button accessibility sizing (native)", () => {
  it.each(SIZES)(
    "size %s floors the pill with min-h so a wrapped label can grow it",
    async (size) => {
      await cleanup();
      await render(<Button label="Continue" size={size} onPress={() => undefined} />);
      const className = screen.getByRole("button", { name: "Continue" }).props[
        "className"
      ] as string;
      expect(className).not.toMatch(FIXED_HEIGHT);
      expect(className).toContain("min-h-");
    },
  );

  it("lets the label shrink and wrap instead of clipping, without a line cap", async () => {
    await render(<Button label="Continue" onPress={() => undefined} />);
    const label = screen.getByText("Continue");
    expect(label.props["numberOfLines"]).toBeUndefined();
    expect(label.props["className"]).toContain("shrink");
  });

  it("centres wrapped label lines for the default centre alignment", async () => {
    await render(<Button label="Continue" onPress={() => undefined} />);
    expect(screen.getByText("Continue").props["className"]).toContain("text-center");
  });

  it("keeps the start-aligned label greedy and start-aligned", async () => {
    await render(<Button label="Continue" align="start" onPress={() => undefined} />);
    const className = screen.getByText("Continue").props["className"] as string;
    expect(className).toContain("flex-1");
    expect(className).not.toContain("text-center");
  });
});
